import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  encodeFunctionData,
  fallback,
  formatTransactionReceipt,
  http,
  keccak256,
  parseEventLogs,
  type Address,
  type Hex,
  type TransactionReceipt,
} from 'viem'
import { OPEN_ALARM_ADDRESS, openAlarmAbi } from '../chain/contract'
import { chain, READ_RPC_URLS, SYNC_RPC_URLS } from '../chain/monad'
import { getBurnerAccount, type Role } from './burner'

/**
 * Verilen sıradaki RPC adreslerini dener. Her adres tek kez denenir (kendi içinde yeniden deneme yok);
 * hata ya da istek sınırı olursa sıradaki adrese geçilir.
 */
function makeTransport(urls: readonly string[]) {
  return fallback(
    urls.map((url) => http(url, { retryCount: 0, timeout: 6_000 })),
    { retryCount: 1 },
  )
}

/**
 * Tüm okumalar bu istemciden yapılır. Sayfalar kendi istemcisini kurmaz.
 * Aynı anda yapılan sözleşme okumaları tek bir istekte birleştirilir (multicall), RPC istek sayısı düşer.
 */
export const publicClient = createPublicClient({
  chain,
  transport: makeTransport(READ_RPC_URLS),
  pollingInterval: 250,
  batch: { multicall: { wait: 16 } },
})

export type WriteFunction = 'registerSensor' | 'submitReading' | 'reportSilence' | 'approveClose'

export type WriteCall = {
  functionName: WriteFunction
  args: readonly unknown[]
  /** Gaz limiti. Verilmezse GAS_LIMITS kullanılır. Monad limit kadar ücret keser; gereğinden büyük verme. */
  gas?: bigint
  /** Göndermeden önce simüle et (revert nedenini ücretsiz öğrenir). submitReading dışında varsayılan true. */
  simulate?: boolean
}

export type SendResult = {
  hash: Hex
  receipt: TransactionReceipt
  /** Gönderimden onaya geçen süre (milisaniye). */
  ms: number
  /** İşlemin ürettiği OpenAlarm event'leri, çözümlenmiş hâlde. */
  events: ReturnType<typeof parseEventLogs<typeof openAlarmAbi>>
}

/**
 * Sabit gaz limitleri: `forge test --gas-report` ölçümü + işlem taban maliyeti (yaklaşık 21.500), üstüne ~%20 pay.
 * Monad harcanan gaz kadar değil, limit kadar ücret keser; bu yüzden limitler dar tutulur.
 * Ölçümler (çağrı gazı): olay açan ölçüm 192.848, sıradan ölçüm 46.263, ilk ölçüm ya da açık olayda
 * aşım 63.263, kapatma onayı en çok 58.680, kesinti bildirimi en çok 189.855, sensör kaydı 173.172.
 */
export const GAS_LIMITS: Record<WriteFunction, bigint> = {
  registerSensor: 260_000n,
  submitReading: 260_000n,
  reportSilence: 260_000n,
  approveClose: 100_000n,
}

/** Sıradan (güvenli aralıkta, olay açmayan) bir ölçüm için gaz limiti. */
export const READING_GAS_NORMAL = 80_000n
/** İlk ölçüm ya da açık olay sürerken gelen aşım için gaz limiti. */
export const READING_GAS_MID = 100_000n

/**
 * Bir ölçüm için en dar güvenli gaz limiti. Olay açacak ölçüm depoya yeni kayıt yazdığı için pahalıdır;
 * sıradan ölçüm ucuzdur. Benzetim her gönderimde bunu kullanmalı.
 */
export function readingGas(
  sensor: { minValue: bigint; maxValue: bigint; activeIncidentId: bigint; readingCount: bigint },
  value: bigint,
): bigint {
  const outOfRange = value < sensor.minValue || value > sensor.maxValue
  if (outOfRange && sensor.activeIncidentId === 0n) return GAS_LIMITS.submitReading
  if (outOfRange || sensor.readingCount === 0n) return READING_GAS_MID
  return READING_GAS_NORMAL
}

const nonces = new Map<Role, number>()
const queues = new Map<Role, Promise<unknown>>()
let feeCache: { at: number; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint } | null = null

/** Hızlı gönderim (eth_sendRawTransactionSync) için adres başına birer istemci; her biri tek kez denenir. */
const syncClients = SYNC_RPC_URLS.map((url) =>
  createPublicClient({ chain, transport: http(url, { retryCount: 0, timeout: 5_000 }) }),
)
/** Bir adres hızlı gönderimi desteklemiyorsa bir daha denenmez. */
const syncUnsupported = new Set<number>()

async function currentFees() {
  if (feeCache && Date.now() - feeCache.at < 20_000) return feeCache
  const fees = await publicClient.estimateFeesPerGas()
  feeCache = { at: Date.now(), maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas }
  return feeCache
}

async function nextNonce(role: Role): Promise<number> {
  const cached = nonces.get(role)
  if (cached !== undefined) return cached
  return publicClient.getTransactionCount({ address: getBurnerAccount(role).address, blockTag: 'pending' })
}

function errorText(e: unknown): string {
  return e instanceof BaseError ? `${e.shortMessage} ${e.details}` : e instanceof Error ? e.message : String(e)
}

function isMethodMissing(e: unknown): boolean {
  return /-32601|method not found|not supported|does not exist|unknown method|not available/i.test(errorText(e))
}

/** Düğüm bu işlemi zaten biliyor: önceki bir deneme ulaşmış demektir, hata değildir. */
function isAlreadyKnown(e: unknown): boolean {
  return /already known|already imported|known transaction|already exists|nonce too low/i.test(errorText(e))
}

type RawTx = { to: Address; data?: Hex; value?: bigint; gas: bigint }

/**
 * İşlemi bir kez imzalar, sonra onaylanana kadar aynı imzalı işlemi gönderir.
 * 1) Hızlı yol: eth_sendRawTransactionSync destekleyen adresler sırayla, birer kez (makbuz aynı çağrıda gelir).
 * 2) Yedek yol: eth_sendRawTransaction tüm adreslerde sırayla, ardından makbuz okuma istemcisinden beklenir.
 * İşlem tek imzalı olduğu için birden fazla adrese gitmesi zararsızdır; zincir onu bir kez işler.
 */
async function signAndSubmit(role: Role, tx: RawTx): Promise<{ receipt: TransactionReceipt; ms: number }> {
  const account = getBurnerAccount(role)
  const [nonce, fees] = await Promise.all([nextNonce(role), currentFees()])
  const serialized = await account.signTransaction({
    chainId: chain.id,
    type: 'eip1559',
    nonce,
    to: tx.to,
    data: tx.data,
    value: tx.value ?? 0n,
    gas: tx.gas,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  })
  const hash = keccak256(serialized)

  const started = performance.now()
  try {
    let receipt: TransactionReceipt | null = null

    for (const [i, client] of syncClients.entries()) {
      if (syncUnsupported.has(i)) continue
      try {
        const raw = await client.request({ method: 'eth_sendRawTransactionSync', params: [serialized] } as never)
        receipt = formatTransactionReceipt(raw as never) as TransactionReceipt
        break
      } catch (e) {
        if (isMethodMissing(e)) syncUnsupported.add(i)
        if (isAlreadyKnown(e)) break // önceki deneme ulaşmış; makbuzu aşağıda bekle
        // istek sınırı ya da ağ hatası: sıradaki adresi dene
      }
    }

    if (!receipt) {
      try {
        await publicClient.request({ method: 'eth_sendRawTransaction', params: [serialized] })
      } catch (e) {
        if (!isAlreadyKnown(e)) throw e
      }
      receipt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 300, timeout: 20_000 })
    }

    nonces.set(role, nonce + 1)
    if (receipt.status !== 'success') {
      nonces.delete(role)
      throw new Error('İşlem zincire girdi ama geri alındı (revert).')
    }
    return { receipt, ms: Math.round(performance.now() - started) }
  } catch (e) {
    nonces.delete(role) // sıradaki işlem nonce'u zincirden yeniden okur
    throw e
  }
}

async function doSend(role: Role, call: WriteCall): Promise<SendResult> {
  const contractCall = { abi: openAlarmAbi, functionName: call.functionName, args: call.args }

  if (call.simulate ?? call.functionName !== 'submitReading') {
    await publicClient.simulateContract({
      ...contractCall,
      address: OPEN_ALARM_ADDRESS,
      account: getBurnerAccount(role),
    } as never)
  }

  const { receipt, ms } = await signAndSubmit(role, {
    to: OPEN_ALARM_ADDRESS,
    data: encodeFunctionData(contractCall as never),
    gas: call.gas ?? GAS_LIMITS[call.functionName],
  })
  return {
    hash: receipt.transactionHash,
    receipt,
    ms,
    events: parseEventLogs({ abi: openAlarmAbi, logs: receipt.logs }),
  }
}

function enqueue<T>(role: Role, task: () => Promise<T>): Promise<T> {
  const previous = queues.get(role) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(task)
  queues.set(role, next)
  return next
}

/**
 * Bir rolün demo cüzdanıyla OpenAlarm'a işlem gönderir ve onayı bekler.
 * Aynı rolün işlemleri sıraya girer (nonce çakışmaz). Gaz limiti ve ücret burada ayarlanır.
 */
export function sendAndWait(role: Role, call: WriteCall): Promise<SendResult> {
  return enqueue(role, () => doSend(role, call))
}

/**
 * Bir demo cüzdanından başka bir adrese testnet MON gönderir. Kurulum sayfası, tek bir cüzdana
 * gönderilen MON'u diğer demo cüzdanlarına dağıtmak için kullanır. Aynı rolün sırasına girer.
 */
export function transferMon(role: Role, to: Address, value: bigint): Promise<Hex> {
  return enqueue(role, async () => {
    const { receipt } = await signAndSubmit(role, { to, value, gas: 21_000n })
    return receipt.transactionHash
  })
}

/** Sözleşmenin revert adı (ör. "NotSilent"); sözleşme hatası değilse null. */
export function revertName(e: unknown): string | null {
  if (!(e instanceof BaseError)) return null
  const reverted = e.walk((inner) => inner instanceof ContractFunctionRevertedError)
  return reverted instanceof ContractFunctionRevertedError ? (reverted.data?.errorName ?? null) : null
}

const REVERT_MESSAGES: Record<string, string> = {
  InvalidConfig: 'Sensör ayarı geçersiz. Alt eşik üst eşikten küçük olmalı; temsilci işletmeden farklı olmalı.',
  UnknownSensor: 'Bu numarada bir sensör yok.',
  NotReporter: 'Bu cüzdan bu sensöre veri gönderemez.',
  NotApprover: 'Bu cüzdan bu sensörün işletmesi ya da temsilcisi değil.',
  NoActiveIncident: 'Açık bir olay yok.',
  NotSilent: 'Sensör susmuş değil: sessizlik süresi henüz dolmadı.',
  SilenceAlreadyReported: 'Bu kesinti zaten bildirildi.',
}

/** Hata için kullanıcıya gösterilecek Türkçe açıklama. */
export function errorMessage(e: unknown): string {
  const name = revertName(e)
  if (name) return REVERT_MESSAGES[name] ?? `Sözleşme işlemi reddetti (${name}).`
  const text = e instanceof BaseError ? `${e.shortMessage} ${e.details}` : e instanceof Error ? e.message : String(e)
  if (/insufficient (funds|balance)|reserve balance/i.test(text)) {
    return 'Cüzdanda yeterli MON yok. Kurulum sayfasından bakiyeyi kontrol et.'
  }
  if (/fetch|network|timeout|timed out|429/i.test(text)) return 'Ağa ulaşılamadı ya da istek sınırı aşıldı. Birazdan yeniden dene.'
  return e instanceof BaseError ? e.shortMessage : text
}
