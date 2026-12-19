// Sözleşme derlemesinden (contracts/out) ABI'yi alır ve src/chain/abi.ts dosyasını üretir.
// Kullanım: önce contracts/ içinde `forge build`, sonra web/ içinde `pnpm abi`.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const artifact = resolve(here, '../../contracts/out/OpenAlarm.sol/OpenAlarm.json')
const target = resolve(here, '../src/chain/abi.ts')

const { abi } = JSON.parse(readFileSync(artifact, 'utf8'))
const body = `// BU DOSYA ÜRETİLİR, ELLE DEĞİŞTİRME. Kaynak: contracts/src/OpenAlarm.sol
// Yenilemek için: contracts/ içinde \`forge build\`, sonra web/ içinde \`pnpm abi\`.
export const openAlarmAbi = ${JSON.stringify(abi, null, 2)} as const
`
writeFileSync(target, body)
console.log(`abi.ts yazıldı: ${abi.length} kayıt`)
