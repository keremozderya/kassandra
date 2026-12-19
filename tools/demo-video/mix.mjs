// Seslendirme parçalarını videonun zaman çizelgesine yerleştirir ve müzikle karıştırır.
// Her parça baştaki ve sondaki sessizliğinden arındırılır, kendi aralığına sığmıyorsa en çok %12 hızlandırılır,
// konuşma sırasında müzik kısılır (sidechain). Kullanım:
//   node mix.mjs <ses klasörü> <sessiz video.mp4> <müzik.wav> <çıktı.mp4>
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

const [voiceDir, video, music, target] = process.argv.slice(2).map((p) => path.resolve(p))
const work = path.join(path.dirname(target), 'voice')
fs.rmSync(work, { recursive: true, force: true })
fs.mkdirSync(work, { recursive: true })

const run = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
const durationOf = (file) => {
  try { execFileSync(ffmpeg, ['-hide_banner', '-i', file], { stdio: ['ignore', 'pipe', 'pipe'] }) } catch (e) {
    const m = String(e.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/)
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
  }
  return 0
}

// Dosya adındaki zaman damgasına göre üretim sırası = cümle numarası.
const files = fs.readdirSync(voiceDir).filter((f) => /\.(mp3|wav|m4a)$/i.test(f)).sort()
// Cümle no → en erken başlangıç ve en geç bitiş (saniye). `skip`: süre yetmediği için kullanılmayan cümle.
const PLAN = {
  1: [0.5, 4.6], 2: [7.75, 9.35], 3: [12.2, 16.6],
  4: [16.8, 21.0], 5: [0, 24.7], 6: [0, 28.7], 7: [0, 35.7],
  8: [36.1, 40.2], 9: [40.3, 42.7], 10: [42.8, 47.7], 11: [0, 50.6],
  12: [55.6, 58.7], 13: [0, 66.0], 14: 'skip',
  15: [66.4, 69.8], 16: [0, 73.6], 17: [74.0, 79.3], 18: [0, 83.1], 19: [0, 85.1],
}
const GAP = 0.22, MAX_TEMPO = 1.12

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
  const dur = raw / tempo
  prevEnd = start + dur
  clips.push({ no, file: trimmed, raw: +raw.toFixed(2), start: +start.toFixed(2), tempo: +tempo.toFixed(3), end: +prevEnd.toFixed(2), late: +(prevEnd - plan[1]).toFixed(2) })
}

const used = clips.filter((c) => !c.skipped)
const total = durationOf(video).toFixed(2) // ses, videonun sonuna kadar sürsün
const inputs = ['-i', video, '-i', music]
for (const c of used) inputs.push('-i', c.file)
const chains = used.map((c, k) =>
  `[${k + 2}:a]atempo=${c.tempo},highpass=f=75,aformat=sample_rates=44100:channel_layouts=stereo,adelay=${Math.round(c.start * 1000)}:all=1[v${k}]`)
const filter = [
  ...chains,
  `${used.map((_, k) => `[v${k}]`).join('')}amix=inputs=${used.length}:normalize=0:dropout_transition=0,acompressor=threshold=-21dB:ratio=3:attack=8:release=160:makeup=2,volume=1.1,apad=whole_dur=${total},asplit=2[vo][sc]`,
  `[1:a]highpass=f=40,lowshelf=f=110:g=-3,aformat=sample_rates=44100:channel_layouts=stereo[mu]`,
  `[mu][sc]sidechaincompress=threshold=0.015:ratio=9:attack=70:release=650:makeup=1[duck]`,
  `[duck][vo]amix=inputs=2:normalize=0:dropout_transition=0,volume=2.5dB,alimiter=limit=0.84:level=false[a]`,
].join(';')

run([...inputs, '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', total, '-movflags', '+faststart', target])

console.table(clips.map((c) => (c.skipped ? { no: c.no, durum: 'kullanılmadı' } : { no: c.no, ham: c.raw, baslangic: c.start, hiz: c.tempo, bitis: c.end, tasma: c.late > 0 ? c.late : 0 })))
console.log(JSON.stringify({ target, clips: used.length, videoDuration: durationOf(target).toFixed(2), sizeMB: (fs.statSync(target).size / 1e6).toFixed(2) }))
