import { defineChain } from 'viem'
import { monadTestnet } from 'viem/chains'

const envChainId = Number(import.meta.env.VITE_CHAIN_ID ?? monadTestnet.id)

/** RPC adresi. Yerel zincir için `.env.local` içinde VITE_RPC_URL ver. */
export const RPC_URL: string = import.meta.env.VITE_RPC_URL ?? 'https://testnet-rpc.monad.xyz'

/** Varsayılan Monad testnet (10143). VITE_CHAIN_ID verilirse yerel zincir (ör. anvil 31337). */
export const chain =
  envChainId === monadTestnet.id
    ? monadTestnet
    : defineChain({
        id: envChainId,
        name: 'Yerel zincir',
        nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
        rpcUrls: { default: { http: [RPC_URL] } },
      })

export const IS_TESTNET = chain.id === monadTestnet.id

/*
 * RPC adresleri. Etkinlik ağında herkes aynı çıkış adresini paylaştığı için resmî adres
 * (testnet-rpc.monad.xyz) ve monadinfra isteklerin çoğunu HTTP 429 ile reddediyor (19 Aralık 14:04: 2/6).
 * drpc sorunsuz cevap veriyor ama eth_sendRawTransactionSync desteklemiyor.
 * ankr'ın ücretsiz eth_call kotası birkaç dakikada doluyor; okumada son çare. İşlem gönderiminde
 * (eth_sendRawTransactionSync) çalışıyor: 14:11 denemesinde 13 işlemin 13'ü başarılı, medyan 437 ms.
 */
const DRPC = 'https://monad-testnet.drpc.org'
const OFFICIAL = 'https://testnet-rpc.monad.xyz'
const MONADINFRA = 'https://rpc-testnet.monadinfra.com'
const ANKR = 'https://rpc.ankr.com/monad_testnet'

/** Okuma ve düz işlem gönderimi (eth_sendRawTransaction) sırası. */
export const READ_RPC_URLS: readonly string[] = IS_TESTNET ? [DRPC, OFFICIAL, MONADINFRA, ANKR] : [RPC_URL]

/** Makbuzu aynı çağrıda döndüren gönderimi (eth_sendRawTransactionSync) destekleyen adresler. */
export const SYNC_RPC_URLS: readonly string[] = IS_TESTNET ? [OFFICIAL, MONADINFRA, ANKR] : [RPC_URL]

export const EXPLORER_URL = 'https://testnet.monadvision.com'

export function txUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`
}

export function addressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`
}
