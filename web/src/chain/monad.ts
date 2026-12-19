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
 * (testnet-rpc.monad.xyz) isteklerin çoğunu HTTP 429 ile reddediyor; bu yüzden sıranın başında değil.
 * Sıradaki adres, önceki hata verirse ya da cevap vermezse denenir. 19 Aralık 14:04 ölçümü:
 * ankr ve drpc 6/6 başarılı, resmî adres ve monadinfra 2/6.
 */
const ANKR = 'https://rpc.ankr.com/monad_testnet'
const DRPC = 'https://monad-testnet.drpc.org'
const OFFICIAL = 'https://testnet-rpc.monad.xyz'
const MONADINFRA = 'https://rpc-testnet.monadinfra.com'

/** Okuma sırası. */
export const READ_RPC_URLS: readonly string[] = IS_TESTNET ? [ANKR, DRPC, OFFICIAL, MONADINFRA] : [RPC_URL]

/**
 * Yazma sırası. drpc sona alındı: eth_sendRawTransactionSync desteklemiyor,
 * oraya düşülürse işlem gönder-sonra-bekle yoluna geçer (bkz. lib/clients.ts).
 */
export const WRITE_RPC_URLS: readonly string[] = IS_TESTNET ? [ANKR, OFFICIAL, MONADINFRA, DRPC] : [RPC_URL]

export const EXPLORER_URL = 'https://testnet.monadvision.com'

export function txUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`
}

export function addressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`
}
