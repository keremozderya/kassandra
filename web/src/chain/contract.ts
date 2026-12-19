import type { Address } from 'viem'

export { openAlarmAbi } from './abi'

/**
 * Monad testnet'teki OpenAlarm adresi. Deploy'dan sonra Kerem (Claude) günceller.
 * Yerel zincirde `.env.local` içindeki VITE_OPEN_ALARM_ADDRESS bunu ezer.
 */
const TESTNET_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export const OPEN_ALARM_ADDRESS: Address =
  (import.meta.env.VITE_OPEN_ALARM_ADDRESS as Address | undefined) ?? TESTNET_ADDRESS

/** Adres henüz ayarlanmadıysa false. Sayfalar bu durumda zincire istek göndermemeli. */
export const IS_CONTRACT_SET = OPEN_ALARM_ADDRESS !== '0x0000000000000000000000000000000000000000'
