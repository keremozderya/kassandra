// Seslendirme parçalarını videonun zaman çizelgesine yerleştirir ve müzikle karıştırır.
// Her cümle, anlattığı görüntünün başladığı ana sabitlenir (öncekinin arkasına zincirlenmez);
// aralığına sığmayan cümle en çok %12 hızlandırılır, yine sığmayan kullanılmaz.
// Konuşma sırasında müzik kısılır (sidechain). Kullanım:
//   node mix.mjs <ses klasörü> <sessiz video.mp4> <müzik.wav> <çıktı.mp4>
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

const [voiceDir, video, music, target] = process.argv.slice(2).map((p) => path.resolve(p))
const work = path.join(path.dirname(target), 'voice')
fs.rmSync(work, { recursive: true, force: true })
fs.mkdirSync(work, { recursive: true })

const run = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
const probe = (args) => String(spawnSync(ffmpeg, ['-hide_banner', ...args], { encoding: 'utf8' }).stderr)
const durationOf = (file) => {
  const m = probe(['-i', file]).match(/Duration: (\d+):(\d+):([\d.]+)/)
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

// Dosya adındaki zaman damgasına göre üretim sırası = cümle numarası.
const files = fs.readdirSync(voiceDir).filter((f) => /\.(mp3|wav|m4a)$/i.test(f)).sort()
// Cümle no → [görüntünün başladığı an, en geç bitiş] (saniye). 'skip': araya sığmadığı için kullanılmayan cümle.
const PLAN = {
  1: [0.5, 4.6], // Amasra kartı
  2: [7.75, 9.35], // saat 18:09
  3: [12.5, 16.27], // ışıklar yanarken; yazı 13,1
  4: [16.45, 20.51], // soru (16,8)
  5: [20.69, 24.27], // üç "İşletme" satırı (20,4), üstü çiziliyor (22,8)
  6: [24.45, 28.62], // Kassandra kartı (24,05)
  7: [28.8, 34.96], // demo (27,2)
  8: [35.14, 39.4], // eşik aşılıyor (36,7)
  9: [39.6, 42.3], // kapatma denemesi
  10: [42.6, 47.5], // ret (42,4)
  11: [47.7, 50.6], // sensör susuyor (46,9)
  12: [55.5, 58.6], // kesinti zincire yazıldı (55,4)
  13: [58.75, 65.9], // kapanış koşulları (58,3), kapandı (64,9)
  14: 'skip',
  15: [66.3, 69.4],
  16: [69.6, 73.4],
  17: [73.9, 79.0], // kapanış kartı (73,3)
  18: [79.2, 82.6],
  19: [82.8, 85.0],
}
const GAP = 0.18, MAX_TEMPO = 1.12

const clips = []
let prevEnd = 0
for (const [i, name] of files.entries()) {
  const no = i + 1
  const plan = PLAN[no]
  if (!plan || plan === 'skip') { clips.push({ no, skipped: true }); continue }
  const trimmed = path.join(work, `${String(no).padStart(2, '0')}.wav`)
  run(['-i', path.join(voiceDir, name), '-af',
    'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse',
    '-ar', '44100', '-ac', '1', trimmed])
  const raw = durationOf(trimmed)
  const start = Math.max(plan[0], prevEnd + GAP)
  const room = plan[1] - start
  const tempo = raw > room ? Math.min(MAX_TEMPO, raw / room) : 1
  prevEnd = start + raw / tempo
  clips.push({ no, file: trimmed, raw: +raw.toFixed(2), anchor: plan[0], start: +start.toFixed(2), tempo: +tempo.toFixed(3), end: +prevEnd.toFixed(2) })
}

const used = clips.filter((c) => !c.skipped)
const total = durationOf(video).toFixed(2) // ses, videonun sonuna kadar sürsün

// 1. geçiş: yalnızca ses hattı (konumları ölçebilmek için ayrı dosya)
const bus = path.join(work, 'bus.wav')
const busInputs = used.flatMap((c) => ['-i', c.file])
const busFilter = [
  ...used.map((c, k) => `[${k}:a]atempo=${c.tempo},highpass=f=75,aformat=sample_rates=44100:channel_layouts=stereo,adelay=${Math.round(c.start * 1000)}:all=1[v${k}]`),
  `${used.map((_, k) => `[v${k}]`).join('')}amix=inputs=${used.length}:normalize=0:dropout_transition=0,acompressor=threshold=-21dB:ratio=3:attack=8:release=160:makeup=2,volume=1.1,apad=whole_dur=${total}[vo]`,
].join(';')
run([...busInputs, '-filter_complex', busFilter, '-map', '[vo]', '-t', total, bus])

// 2. geçiş: müzik + ses
const filter = [
  `[2:a]asplit=2[vo][sc]`,
  `[1:a]highpass=f=40,lowshelf=f=110:g=-3,aformat=sample_rates=44100:channel_layouts=stereo[mu]`,
  `[mu][sc]sidechaincompress=threshold=0.015:ratio=9:attack=70:release=650:makeup=1[duck]`,
  `[duck][vo]amix=inputs=2:normalize=0:dropout_transition=0,volume=2.5dB,alimiter=limit=0.84:level=false[a]`,
].join(';')
run(['-i', video, '-i', music, '-i', bus, '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', total, '-movflags', '+faststart', target])

// Ölçüm: ses hattında konuşmanın gerçekten başladığı anlar (plandaki başlangıçlarla aynı olmalı).
const det = probe(['-i', bus, '-af', 'silencedetect=noise=-45dB:d=0.12', '-f', 'null', '-'])
const starts = [...det.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]))
for (const c of used) {
  const hit = starts.reduce((best, s) => (Math.abs(s - c.start) < Math.abs(best - c.start) ? s : best), Infinity)
  c.measured = +hit.toFixed(2)
  c.drift = +(hit - c.start).toFixed(2)
}

console.table(clips.map((c) => (c.skipped ? { no: c.no, durum: 'kullanılmadı' } : { no: c.no, ham: c.raw, goruntu: c.anchor, baslangic: c.start, olculen: c.measured, sapma: c.drift, hiz: c.tempo, bitis: c.end })))
console.log(JSON.stringify({ target, clips: used.length, videoDuration: durationOf(target).toFixed(2), maxDrift: Math.max(...used.map((c) => Math.abs(c.drift))) }))
