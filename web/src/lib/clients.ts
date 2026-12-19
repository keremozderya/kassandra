import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  http,
  parseEventLogs,
  type Hex,
  type TransactionReceipt,
} from 'viem'
import { OPEN_ALARM_ADDRESS, openAlarmAbi } from '../chain/contract'
import { chain, RPC_URL } from '../chain/monad'
import { getBurnerAccount, type Role } from './burner'

/** Tüm okumalar bu istemciden yapılır. Sayfalar kendi istemcisini kurmaz. */
export const publicClient = createPublicClient({ chain, transport: http(RPC_URL), pollingInterval: 250 })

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
 * Sabit gaz limitleri. `forge test --gas-report` ile ölçülen en yüksek değerin yaklaşık 1,25 katı.
 * Monad harcanan gaz kadar değil, limit kadar ücret keser.
 */
export const GAS_LIMITS: Record<WriteFunction, bigint> = {
  registerSensor: 400_000n,
  submitReading: 260_000n,
  reportSilence: 260_000n,
  approveClose: 120_000n,
}

/** Olay açmayan sıradan bir ölçüm için gaz limiti (bkz. `readingGas`). */
export const READING_GAS_NORMAL = 90_000n

/**
 * Bir ölçüm için uygun gaz limiti. Güvenli aralıktaki ölçüm ucuzdur; olay açabilecek
 * (aralık dışı ve açık olay yokken gelen) ölçüm depoya yeni kayıt yazdığı için pahalıdır.
 */
export function readingGas(
  sensor: { minValue: bigint; maxValue: bigint; activeIncidentId: bigint },
  value: bigint,
): bigint {
  const outOfRange = value < sensor.minValue || value > sensor.maxValue
  return outOfRange && sensor.activeIncidentId === 0n ? GAS_LIMITS.submitReading : READING_GAS_NORMAL
}

const wallets = new Map<Role, ReturnType<typeof makeWallet>>()
const nonces = new Map<Role, number>()
const queues = new Map<Role, Promise<unknown>>()
let syncSupported = true
let feeCache: { at: number; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint } | null = null

function makeWallet(role: Role) {
  return createWalletClient({ account: getBurnerAccount(role), chain, transport: http(RPC_URL) })
}

function walletFor(role: Role) {
  let wallet = wallets.get(role)
  if (!wallet) {
    wallet = makeWallet(role)
    wallets.set(role, wallet)
  }
  return wallet
}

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

function isMethodMissing(e: unknown): boolean {
  const text = e instanceof BaseError ? `${e.shortMessage} ${e.details}` : String(e)
  return /-32601|method not found|not supported|does not exist|unknown method|not available/i.test(text)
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

  const wallet = walletFor(role)
  const [nonce, fees] = await Promise.all([nextNonce(role), currentFees()])
  const request = {
    to: OPEN_ALARM_ADDRESS,
    data: encodeFunctionData(contractCall as never),
    gas: call.gas ?? GAS_LIMITS[call.functionName],
    nonce,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  }

  const sendThenWait = async () => {
    const hash = await wallet.sendTransaction(request)
    return publicClient.waitForTransactionReceipt({ hash, pollingInterval: 250 })
  }

  const started = performance.now()
  try {
    let receipt: TransactionReceipt
    if (syncSupported) {
      try {
        // eth_sendRawTransactionSync: Monad makbuzu aynı çağrıda döndürür.
        receipt = await wallet.sendTransactionSync(request)
      } catch (e) {
        if (!isMethodMissing(e)) throw e
        syncSupported = false
        receipt = await sendThenWait()
      }
    } else {
      receipt = await sendThenWait()
    }
    const ms = Math.round(performance.now() - started)
    nonces.set(role, nonce + 1)
    if (receipt.status !== 'success') {
      nonces.delete(role)
      throw new Error('İşlem zincire girdi ama geri alındı (revert).')
    }
    return {
      hash: receipt.transactionHash,
      receipt,
      ms,
      events: parseEventLogs({ abi: openAlarmAbi, logs: receipt.logs }),
    }
  } catch (e) {
    nonces.delete(role) // sıradaki işlem nonce'u zincirden yeniden okur
    throw e
  }
}

/**
 * Bir rolün demo cüzdanıyla OpenAlarm'a işlem gönderir ve onayı bekler.
 * Aynı rolün işlemleri sıraya girer (nonce çakışmaz). Gaz limiti ve ücret burada ayarlanır.
 */
export function sendAndWait(role: Role, call: WriteCall): Promise<SendResult> {
  const previous = queues.get(role) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(() => doSend(role, call))
  queues.set(role, next)
  return next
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
