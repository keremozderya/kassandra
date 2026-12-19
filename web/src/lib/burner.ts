import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts'
import type { Address, Hex } from 'viem'

/**
 * Demo cüzdanları. Her rol için tarayıcıda bir anahtar üretilir ve localStorage'da tutulur.
 * Yalnızca testnet içindir: gerçek değer taşıyan hesap burada kullanılmaz.
 */
export type Role = 'operator' | 'representative' | 'reporter' | 'watcher'

export const ROLES: readonly Role[] = ['operator', 'representative', 'reporter', 'watcher']

export const ROLE_LABELS: Record<Role, string> = {
  operator: 'İşletme',
  representative: 'Temsilci',
  reporter: 'Sensör',
  watcher: 'İzleyici',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  operator: 'Sensörü kaydeder, kapatma için birinci onayı verir.',
  representative: 'Bağımsız taraf. Kapatma için ikinci onayı verir.',
  reporter: 'Ölçümleri zincire gönderen anahtar.',
  watcher: 'Veri kesintisini zincire bildiren bağımsız süreç.',
}

// Anahtar öneki eski çalışma adını taşır; değiştirilirse tarayıcılardaki demo cüzdanları kaybolur.
const STORAGE_PREFIX = 'acik-alarm:burner:'
const cache = new Map<Role, PrivateKeyAccount>()

export function getBurnerAccount(role: Role): PrivateKeyAccount {
  const cached = cache.get(role)
  if (cached) return cached

  const storageKey = STORAGE_PREFIX + role
  let privateKey = localStorage.getItem(storageKey) as Hex | null
  if (!privateKey) {
    privateKey = generatePrivateKey()
    localStorage.setItem(storageKey, privateKey)
  }
  const account = privateKeyToAccount(privateKey)
  cache.set(role, account)
  return account
}

export function getBurnerAddress(role: Role): Address {
  return getBurnerAccount(role).address
}
