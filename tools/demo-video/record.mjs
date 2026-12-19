// Kassandra demo videosu kaydedici.
// Yerelde çalışan siteyi (BASE) tek bir 1920×1080 film sayfasında açar, açılış ve kapanış kartlarını
// gösterir, altı demo adımını gerçek işlemlerle oynatır ve sayfayı videoya kaydeder.
// Kullanım:  node record.mjs wallets   → film tarayıcısındaki demo cüzdan adreslerini yazdırır
//            node record.mjs record    → kaydı alır (çıktı: OUT klasörü, zaman çizelgesi timeline.json)
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BASE = process.env.BASE ?? 'http://localhost:5173'
const OUT = path.resolve(process.env.OUT ?? path.join(HERE, 'out'))
const PROFILE = path.resolve(process.env.PROFILE ?? path.join(HERE, 'profile'))
const MODE = process.argv[2] ?? 'record'
const SHOTS = process.env.SHOTS === '1'
const SILENCE_AFTER = Number(process.env.SILENCE_AFTER ?? 6)
const CLEAN_READINGS = Number(process.env.CLEAN_READINGS ?? 3)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
fs.mkdirSync(OUT, { recursive: true })

const context = await chromium.launchPersistentContext(PROFILE, {
  channel: 'chrome',
  headless: true,
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  ...(MODE === 'record' ? { recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } } : {}),
})
const videoStart = Date.now()
const page = context.pages()[0] ?? (await context.newPage())
page.on('pageerror', (e) => console.log('[pageerror]', e.message))

if (MODE === 'wallets') {
  await page.goto(`${BASE}/#/kurulum`)
  await page.waitForSelector('li')
  await sleep(4500)
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('li')].map((li) => {
      const lines = li.innerText.split('\n').filter(Boolean)
      return { role: lines[0], address: lines.find((x) => /^0x[0-9a-fA-F]{40}$/.test(x)), balance: (li.innerText.match(/[0-9.,]+ MON/) || [''])[0] }
    }),
  )
  console.log(JSON.stringify(rows, null, 1))
  await context.close()
  process.exit(0)
}

// Önce uygulamanın kendi sayfasında (film sayfası değil) sensörü kaydet.
await page.goto(`${BASE}/#/kurulum`)
await page.waitForSelector('li')
if (MODE !== 'layout') {
// Video için ayrı bir sensör kaydet (kısa sessizlik sınırı, az sayıda güvenli ölçüm: kesmesiz çekim için).
const registeredId = await page.evaluate(
  async ({ silenceAfter, cleanReadings }) => {
    const clients = await import('/src/lib/clients.ts')
    const burner = await import('/src/lib/burner.ts')
    const result = await clients.sendAndWait('operator', {
      functionName: 'registerSensor',
      args: ['Metan (benzetim)', '% CH4', 0n, 100n, silenceAfter, cleanReadings, burner.getBurnerAddress('representative'), burner.getBurnerAddress('reporter')],
    })
    const registered = result.events.find((e) => e.eventName === 'SensorRegistered')
    const id = registered.args.sensorId.toString()
    localStorage.setItem('acik-alarm:sensorId', id)
    return id
  },
  { silenceAfter: SILENCE_AFTER, cleanReadings: CLEAN_READINGS },
)
console.log('sensor', registeredId)
if (!registeredId) throw new Error('sensör kaydedilemedi')
globalThis.sensorId = registeredId
}
const sensorId = globalThis.sensorId ?? 'mevcut'


// ---------------------------------------------------------------- film sayfası
await page.route(`${BASE}/__film`, (route) =>
  route.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(HERE, 'film.html'), 'utf8') }),
)
await page.goto(`${BASE}/__film`)
await page.evaluate(() => {
  document.getElementById('card').classList.remove('hidden') // ön hazırlık siyah kartın arkasında
  return document.fonts.ready
})

// Üç sayfayı çerçevelere yükle.
await page.evaluate(() => {
  document.querySelector('iframe[name=pano]').src = '/#/'
  document.querySelector('iframe[name=sensor]').src = '/#/sensor'
  document.querySelector('iframe[name=izleyici]').src = '/#/izleyici'
})
const frameOf = async (name) => {
  for (let i = 0; i < 80; i++) {
    const frame = page.frame({ name })
    if (frame && (await frame.evaluate(() => !!document.querySelector('main h1')).catch(() => false))) return frame
    await sleep(250)
  }
  throw new Error(`çerçeve yüklenmedi: ${name}`)
}
const pano = await frameOf('pano')
const sensor = await frameOf('sensor')
const izleyici = await frameOf('izleyici')

const FRAME_CSS = `
  body > div > header, body > div > footer, #root > div > header, #root > div > footer { display: none !important; }
  main { padding-top: 22px !important; padding-bottom: 22px !important; }
  main > header { margin-bottom: 18px !important; }
  main > header p { display: none !important; }
  ::-webkit-scrollbar { display: none; }
  html { scroll-behavior: smooth; }
  .film-ping { outline: 3px solid #eeede6 !important; outline-offset: 4px !important; }
`
for (const frame of [pano, sensor, izleyici]) await frame.addStyleTag({ content: FRAME_CSS })
// Yan sütundaki iki sayfa kaydırmadan sığsın: operatöre yönelik notlar ve ayrıntı satırları gizlenir.
await sensor.addStyleTag({ content: `main section:first-of-type [role="status"] { display: none !important; }` })
await izleyici.addStyleTag({ content: `main section:first-of-type dl, main section:first-of-type dl ~ *, main section:first-of-type [role="status"] { display: none !important; }` })
await sleep(1500)

if (MODE === 'layout') {
  await page.evaluate(() => { window.film.caption('4 · Sensör susuyor', 'Düzen denetimi: işlem gönderilmiyor.'); return window.film.toDemo() })
  await sleep(2500)
  await page.screenshot({ path: path.join(OUT, 'layout.png') })
  await context.close()
  process.exit(0)
}

// ---------------------------------------------------------------- yardımcılar
const press = (frame, label) =>
  frame.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))
    if (!button) return `yok: ${text}`
    if (button.disabled) return `kapalı: ${text}`
    button.scrollIntoView({ block: 'nearest' })
    button.classList.add('film-ping')
    setTimeout(() => button.classList.remove('film-ping'), 900)
    button.click()
    return 'ok'
  }, label)

const until = async (frame, name, predicate, timeout) => {
  const started = Date.now()
  try {
    await frame.waitForFunction(predicate, null, { timeout, polling: 150 })
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`)
    return true
  } catch {
    console.log(`  ✗ ${name}: ${timeout} ms içinde olmadı`)
    return false
  }
}
const caption = (step, line) => page.evaluate(([s, l]) => window.film.caption(s, l), [step, line])
const mark = (name) => page.evaluate((n) => window.film.mark(n), name)
let shot = 0
const snap = async (name) => {
  if (SHOTS) await page.screenshot({ path: path.join(OUT, `shot-${String(++shot).padStart(2, '0')}-${name}.png`) })
}
const failures = []
const expect = (ok, name) => { if (!ok) failures.push(name) }

// ---------------------------------------------------------------- film
const filmStart = Date.now()
const offsetMs = filmStart - videoStart
console.log('offset ms', offsetMs)

const intro = page.evaluate(async () => {
  await window.film.opening()
  await window.film.problem()
})
if (SHOTS) {
  ;(async () => {
    for (const [at, name] of [[4000, 'saat'], [9000, 'son-olcum'], [13500, 'anma'], [19000, 'soru'], [22500, 'satirlar'], [25500, 'kassandra']]) {
      await sleep(at - (Date.now() - filmStart))
      await snap(name)
    }
  })()
}
// Demo başlamadan birkaç saniye önce benzetimi, ardından izleyiciyi başlat (kartların arkasında).
await sleep(20500 - (Date.now() - filmStart))
console.log('sensör başlat:', await press(sensor, 'Normal'), await press(sensor, 'Başlat'))
await sleep(3500)
console.log('izleyici başlat:', await press(izleyici, 'Başlat'))
await intro
await page.evaluate(() => window.film.toDemo())

// 1 · Normal
await caption('1 · Normal', 'Sensör her saniye ölçümünü Monad’daki sözleşmeye yazıyor. Herkes canlı izleyebiliyor.')
expect(await until(pano, 'pano normal', () => document.querySelector('[aria-live] span')?.innerText.includes('Normal'), 8000), 'normal')
await sleep(4200)
await snap('1-normal')

// 2 · Eşik aşımı
await caption('2 · Eşik aşılıyor', 'Metan eşiği geçtiği an sözleşme bir olay açıyor. Olay herkese açık.')
console.log('yükselt:', await press(sensor, 'Kademeli yükselt'))
expect(await until(pano, 'alarm açıldı', () => document.querySelector('[aria-live] span')?.innerText.includes('Alarm'), 20000), 'alarm')
await mark('alarm')
await sleep(2600)
await snap('2-alarm')

// 3 · İşletme tek başına kapatmayı dener
await caption('3 · İşletme alarmı kapatmayı deniyor', 'Sözleşme reddediyor; deneme zincirde kalıcı olarak kaydediliyor.')
await sleep(900)
console.log('işletme onayı (ret beklenir):', await press(pano, 'İşletme olarak kapatmayı onayla'))
expect(await until(pano, 'ret kaydı', () => /kapatma denemesi reddedildi/.test(document.body.innerText), 12000), 'ret')
await mark('ret')
await sleep(1200)
await pano.evaluate(() => window.scrollTo({ top: 150, behavior: 'smooth' }))
await sleep(3200)
await snap('3-ret')

// 4 · Sensör susar
await pano.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await caption('4 · Sensör susuyor', `Bağımsız izleyici kesintiyi zincire yazıyor. Sürenin dolduğunu (${SILENCE_AFTER} sn) sözleşme denetliyor.`)
console.log('durdur:', await press(sensor, 'Durdur'))
expect(await until(izleyici, 'kesinti bildirildi', () => document.querySelectorAll('tbody tr').length > 0, 22000), 'kesinti')
await mark('kesinti')
await sleep(2800)
await snap('4-kesinti')

// 5 · Kapatma: dört koşul
await caption('5 · Olay ancak dört koşulla kapanıyor', 'Veri güncel, ölçümler güvenli, işletme onayı ve bağımsız temsilci onayı. Tek taraf yetmez.')
console.log('normal + başlat:', await press(sensor, 'Normal'), await press(sensor, 'Başlat'))
expect(
  await until(pano, 'kapatma koşulları', () => {
    const items = [...document.querySelectorAll('section ul li')].map((li) => li.innerText)
    return items.length >= 2 && items[0].includes('(sağlandı)') && items[1].includes('(sağlandı)')
  }, 20000),
  'koşullar',
)
await sleep(700)
console.log('işletme onayı:', await press(pano, 'İşletme olarak kapatmayı onayla'))
expect(await until(pano, 'işletme onayladı', () => /Onay kaydedildi/.test(document.body.innerText), 12000), 'işletme onayı')
await sleep(900)
console.log('temsilci onayı:', await press(pano, 'Temsilci olarak kapatmayı onayla'))
expect(await until(pano, 'olay kapandı', () => /olay kapandı/.test(document.body.innerText), 12000), 'kapandı')
await mark('kapandi')
// Geçmiş tablosu kapanışı gösterene kadar bekle (ayrı aralıkla okunuyor).
expect(await until(pano, 'geçmiş kapalı', () => { const rows = [...document.querySelectorAll('tbody tr')]; return rows.length > 0 && !rows[0].innerText.includes('Açık') }, 6000), 'geçmiş')
await sleep(1600)
await snap('5-kapandi')

// 6 · Kayıt kalır
await caption('6 · Olay kapandı, kayıt duruyor', 'Geçmiş ve reddedilen deneme silinemiyor. Sözleşmenin sahibi yok, yükseltilemiyor. Bugün daha önce ölçtüğümüz medyan onay: 507 ms (61 ölçüm).')
await pano.evaluate(() => {
  const heading = [...document.querySelectorAll('h2')].find((h) => h.textContent.includes('Olay geçmişi'))
  heading?.closest('section')?.scrollIntoView({ block: 'center' })
})
await sleep(5200)
await snap('6-gecmis')

// Kapanış: toplam süre 90 sn'yi aşmayacak şekilde son kartın bekleme süresi ayarlanır.
const elapsed = Date.now() - filmStart
const closingFixed = 250 + 900 + 2200 + 1500 + 320
const hold = Math.max(1800, Math.min(6800, 89200 - elapsed - closingFixed))
console.log('demo bitti', elapsed, 'ms; kapanış bekleme', hold, 'ms')
const closing = page.evaluate((h) => window.film.closing(h), hold)
// Benzetim ve izleyici kapanış kartının arkasında durdurulur; panoda "Veri yok" görünmesin.
await sleep(600)
console.log('durdur:', await press(sensor, 'Durdur'), await press(izleyici, 'Durdur'))
if (SHOTS) { await sleep(5200); await snap('kapanis') }
await closing
const total = Date.now() - filmStart
await sleep(400)

const timeline = await page.evaluate(() => window.film.log)
const video = page.video()
await context.close()
const videoPath = video ? await video.path() : null
const summary = { sensorId, offsetMs, totalMs: total, failures, timeline, video: videoPath }
fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify(summary, null, 1))
console.log(JSON.stringify({ sensorId, offsetMs, totalMs: total, failures, video: videoPath }, null, 1))
