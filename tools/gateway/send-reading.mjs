#!/usr/bin/env node
/**
 * Gerçek bir cihazdan Kassandra (OpenAlarm) sözleşmesine ölçüm gönderir.
 *
 *   node send-reading.mjs --sensor 3 --value 0.42
 *   sensor-okuyucu | node send-reading.mjs --sensor 3 --stdin
 *
 * Anahtar yalnızca KASSANDRA_REPORTER_KEY ortam değişkeninden okunur; dosyaya yazılmaz, ekrana basılmaz.
 * Ölçek, gaz limitleri ve RPC sırası sitedekiyle aynıdır. Kaynak: web/src/lib/clients.ts, web/src/chain/monad.ts.
 * Orada bir şey değişirse burayı da güncelle.
 */
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import {
  BaseError,
  createPublicClient,
  defineChain,
  encodeFunctionData,
  fallback,
  formatTransactionReceipt,
  http,
  isAddress,
  keccak256,
  parseAbi,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { monadTestnet } from 'viem/chains'

const USAGE = `Kullanım:
  node send-reading.mjs --sensor <numara> --value <ölçüm>   tek ölçüm gönderir
  node send-reading.mjs --sensor <numara> --stdin           her satırdaki sayıyı sırayla gönderir

Ölçüm ondalık sayıdır (0.42 ya da 0,42). Eksi değer için --value=-5 yaz.
Gönderici anahtarı KASSANDRA_REPORTER_KEY ortam değişkeninden okunur. Yalnızca testnet içindir.`

const EXIT_FAILED = 1
const EXIT_USAGE = 2

const SCALE = 100
const INT64_MAX = 2n ** 63n - 1n
const MAX_FAILURES_IN_A_ROW = 3

// Monad harcanan gaz kadar değil, limit kadar ücret keser; limitler bu yüzden dar.
const GAS_OPENS_INCIDENT = 260_000n
const GAS_MID = 100_000n
const GAS_NORMAL = 80_000n

const DRPC = 'https://monad-testnet.drpc.org'
const OFFICIAL = 'https://testnet-rpc.monad.xyz'
const MONADINFRA = 'https://rpc-testnet.monadinfra.com'
const ANKR = 'https://rpc.ankr.com/monad_testnet'
const TESTNET_ADDRESS = '0x4F691cF44D061Bc6fa373cEa567805B06A744a52'

const abi = parseAbi([
  'struct Sensor { address operator; address representative; address reporter; int64 minValue; int64 maxValue; uint32 silenceAfter; uint32 cleanReadingsToClose; int64 lastValue; uint64 lastReadingAt; uint32 cleanStreak; uint64 readingCount; uint64 activeIncidentId; bool silenceOpen; string name; string unit; }',
  'function getSensor(uint64 sensorId) view returns (Sensor)',
  'function submitReading(uint64 sensorId, int64 value)',
  'error UnknownSensor()',
  'error NotReporter()',
])

/** Kullanıcının düzeltmesi gereken yanlış: kullanım kodu (2) ile çıkılır. */
class UsageError extends Error {}

function errorText(e) {
  return e instanceof BaseError ? `${e.shortMessage} ${e.details}` : e instanceof Error ? e.message : String(e)
}

function explain(e) {
  // Kendi hatalarımız zaten açıklayıcı; aşağıdaki kalıplar yalnızca viem hataları için.
  if (!(e instanceof BaseError)) return e instanceof Error ? e.message : String(e)
  const text = errorText(e)
  if (/UnknownSensor/.test(text) || e.walk((x) => x?.data?.errorName === 'UnknownSensor')) {
    return 'Bu numarada bir sensör yok.'
  }
  if (/returned no data/.test(text)) return 'Bu adreste Kassandra sözleşmesi yok. Ağ ve KASSANDRA_CONTRACT ayarını kontrol et.'
  if (/insufficient (funds|balance)|reserve balance/i.test(text)) return 'Gönderici cüzdanda yeterli MON yok.'
  if (/fetch|network|timeout|timed out|\b429\b|http request failed/i.test(text)) {
    return 'Ağa ulaşılamadı ya da istek sınırı aşıldı. Birazdan yeniden dene.'
  }
  return e.shortMessage
}

/** "0.42" ya da "0,42" → 42n. Sayı değilse UsageError. */
function parseReading(raw) {
  const text = raw.trim()
  if (!/^[+-]?\d+([.,]\d+)?$/.test(text)) throw new UsageError(`"${text.slice(0, 40)}" bir sayı değil.`)
  const scaled = Math.round(Number(text.replace(',', '.')) * SCALE)
  if (!Number.isSafeInteger(scaled)) throw new UsageError(`"${text.slice(0, 40)}" çok büyük.`)
  return BigInt(scaled)
}

function formatReading(scaled) {
  return (Number(scaled) / SCALE).toFixed(2)
}

function readArgs() {
  let values
  try {
    ;({ values } = parseArgs({
      options: {
        sensor: { type: 'string' },
        value: { type: 'string' },
        stdin: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }))
  } catch (e) {
    throw new UsageError(`Seçenekler anlaşılamadı: ${e.message}`)
  }
  if (values.help) return { help: true }
  if (!values.sensor || !/^\d+$/.test(values.sensor) || BigInt(values.sensor) < 1n || BigInt(values.sensor) > INT64_MAX) {
    throw new UsageError('--sensor 1 ya da daha büyük bir tam sayı olmalı.')
  }
  if (values.stdin === (values.value !== undefined)) throw new UsageError('--value ya da --stdin seçeneklerinden tam birini ver.')
  return {
    sensorId: BigInt(values.sensor),
    reading: values.value === undefined ? null : parseReading(values.value),
  }
}

function readAccount() {
  const key = (process.env.KASSANDRA_REPORTER_KEY ?? '').trim()
  if (!key) throw new UsageError('KASSANDRA_REPORTER_KEY ortam değişkeni boş. Gönderici anahtarını bu değişkenle ver.')
  // Anahtarı hiçbir hata metnine koyma.
  const invalid = new UsageError('KASSANDRA_REPORTER_KEY geçerli bir özel anahtar değil (64 onaltılık basamak olmalı).')
  if (!/^(0x)?[0-9a-fA-F]{64}$/.test(key)) throw invalid
  try {
    return privateKeyToAccount(key.startsWith('0x') ? key : `0x${key}`)
  } catch {
    throw invalid
  }
}

/** Varsayılan Monad testnet. KASSANDRA_RPC_URL verilirse yerel zincir (anvil); o durumda adres de gerekir. */
function readNetwork() {
  const rpc = process.env.KASSANDRA_RPC_URL
  if (!rpc) {
    return {
      chain: monadTestnet,
      address: TESTNET_ADDRESS,
      readUrls: [DRPC, OFFICIAL, MONADINFRA, ANKR],
      syncUrls: [OFFICIAL, MONADINFRA, ANKR],
      txUrl: (hash) => `https://testnet.monadvision.com/tx/${hash}`,
    }
  }
  const address = process.env.KASSANDRA_CONTRACT ?? ''
  if (!isAddress(address)) throw new UsageError('KASSANDRA_RPC_URL verilince KASSANDRA_CONTRACT da geçerli bir adres olmalı.')
  return {
    chain: defineChain({
      id: 31337,
      name: 'Yerel zincir',
      nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
      rpcUrls: { default: { http: [rpc] } },
    }),
    address,
    readUrls: [rpc],
    syncUrls: [rpc],
    txUrl: (hash) => hash,
  }
}

function createSender({ account, network, sensorId }) {
  const { chain, address } = network
  const publicClient = createPublicClient({
    chain,
    transport: fallback(
      network.readUrls.map((url) => http(url, { retryCount: 0, timeout: 6_000 })),
      { retryCount: 1 },
    ),
  })
  const syncClients = network.syncUrls.map((url) =>
    createPublicClient({ chain, transport: http(url, { retryCount: 0, timeout: 5_000 }) }),
  )
  const syncUnsupported = new Set()
  let cachedNonce = null
  let feeCache = null

  const readSensor = () => publicClient.readContract({ address, abi, functionName: 'getSensor', args: [sensorId] })

  const nextNonce = async () =>
    cachedNonce ?? publicClient.getTransactionCount({ address: account.address, blockTag: 'pending' })

  const currentFees = async () => {
    if (!feeCache || Date.now() - feeCache.at > 20_000) {
      feeCache = { at: Date.now(), fees: await publicClient.estimateFeesPerGas() }
    }
    return feeCache.fees
  }

  const isMethodMissing = (e) =>
    /-32601|method not found|not supported|does not exist|unknown method|not available/i.test(errorText(e))
  const isAlreadyKnown = (e) =>
    /already known|already imported|known transaction|already exists|nonce too low/i.test(errorText(e))

  const gasFor = (sensor, value) => {
    const outOfRange = value < sensor.minValue || value > sensor.maxValue
    if (outOfRange && sensor.activeIncidentId === 0n) return GAS_OPENS_INCIDENT
    if (outOfRange || sensor.readingCount === 0n) return GAS_MID
    return GAS_NORMAL
  }

  /** Bir kez imzalar; önce hızlı yol, olmazsa aynı imzalı işlemi düz gönderip makbuzu bekler. */
  const submit = async (value) => {
    const [sensor, nonce, fees] = await Promise.all([readSensor(), nextNonce(), currentFees()])
    const serialized = await account.signTransaction({
      chainId: chain.id,
      type: 'eip1559',
      nonce,
      to: address,
      data: encodeFunctionData({ abi, functionName: 'submitReading', args: [sensorId, value] }),
      value: 0n,
      gas: gasFor(sensor, value),
      maxFeePerGas: fees.maxFeePerGas,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    })
    const hash = keccak256(serialized)
    const started = performance.now()

    try {
      let receipt = null
      for (const [i, client] of syncClients.entries()) {
        if (syncUnsupported.has(i)) continue
        try {
          receipt = formatTransactionReceipt(
            await client.request({ method: 'eth_sendRawTransactionSync', params: [serialized] }),
          )
          break
        } catch (e) {
          if (isMethodMissing(e)) syncUnsupported.add(i)
          if (isAlreadyKnown(e)) break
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
      if (receipt.status !== 'success') throw new Error(`İşlem zincire girdi ama geri alındı (revert): ${hash}`)
      cachedNonce = nonce + 1
      return {
        hash,
        ms: Math.round(performance.now() - started),
        safe: value >= sensor.minValue && value <= sensor.maxValue,
        unit: sensor.unit,
      }
    } catch (e) {
      cachedNonce = null // sıradaki işlem nonce'u zincirden yeniden okur
      throw e
    }
  }

  return { readSensor, submit }
}

async function main() {
  const args = readArgs()
  if (args.help) {
    console.log(USAGE)
    return 0
  }
  const account = readAccount()
  const network = readNetwork()
  const sender = createSender({ account, network, sensorId: args.sensorId })

  // Yanlış anahtar ya da sensör numarası MON harcamadan burada anlaşılır.
  const sensor = await sender.readSensor()
  if (sensor.reporter !== account.address) {
    throw new Error(
      `Bu anahtar sensör ${args.sensorId} için veri gönderemez. Anahtarın adresi: ${account.address}, kayıtlı gönderici: ${sensor.reporter}.`,
    )
  }
  console.log(`Sensör ${args.sensorId}: ${sensor.name}, gönderici ${account.address}`)

  const send = async (value) => {
    const r = await sender.submit(value)
    console.log(
      `${formatReading(value)} ${r.unit} gönderildi${r.safe ? '' : ' (güvenli aralığın dışında)'}. Onay: ${r.ms} ms. İşlem: ${network.txUrl(r.hash)}`,
    )
  }

  if (args.reading !== null) {
    await send(args.reading)
    return 0
  }

  let problems = 0
  let failuresInARow = 0
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    if (!line.trim()) continue
    try {
      await send(parseReading(line))
      failuresInARow = 0
    } catch (e) {
      problems += 1
      if (e instanceof UsageError) {
        console.error(`Satır atlandı: ${e.message}`)
        continue
      }
      failuresInARow += 1
      console.error(`Gönderilemedi (${line.trim().slice(0, 40)}): ${explain(e)}`)
      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
        throw new Error(`Üst üste ${MAX_FAILURES_IN_A_ROW} gönderim başarısız olduğu için durdu.`)
      }
    }
  }
  if (problems > 0) console.error(`Bitti: ${problems} satır gönderilemedi.`)
  return problems > 0 ? EXIT_FAILED : 0
}

try {
  process.exitCode = await main()
} catch (e) {
  console.error(`Hata: ${explain(e)}`)
  if (e instanceof UsageError) console.error(`\n${USAGE}`)
  process.exitCode = e instanceof UsageError ? EXIT_USAGE : EXIT_FAILED
  process.stdin.destroy() // boru açık kalsa da süreç kapansın
}
