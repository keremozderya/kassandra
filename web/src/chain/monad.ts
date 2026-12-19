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

/**
 * Yedek RPC adresleri (yalnızca testnet). Birincil adres istek sınırına takılırsa (HTTP 429)
 * ya da cevap vermezse sıradaki denenir. Etkinlik ağında herkes aynı çıkış adresini paylaştığı
 * için birincil adresin sınırı çabuk doluyor.
 */
export const FALLBACK_RPC_URLS: readonly string[] = IS_TESTNET
  ? ['https://rpc-testnet.monadinfra.com', 'https://monad-testnet.drpc.org', 'https://rpc.ankr.com/monad_testnet']
  : []
export const EXPLORER_URL = 'https://testnet.monadvision.com'

export function txUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`
}

export function addressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`
}
