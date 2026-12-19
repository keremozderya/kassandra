// Kaydı MP4'e çevirir: baştaki hazırlık süresini keser, 30 fps H.264 ve sessiz bir ses izi ekler,
// denetim için belirli saniyelerden kareler çıkarır.
// Kullanım: node convert.mjs <OUT klasörü> <çıktı.mp4>
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

const outDir = path.resolve(process.argv[2])
const target = path.resolve(process.argv[3])
const summary = JSON.parse(fs.readFileSync(path.join(outDir, 'timeline.json'), 'utf8'))
const source = summary.video
const start = (summary.offsetMs / 1000).toFixed(3)
const duration = Math.min(89.9, summary.totalMs / 1000 + 0.3).toFixed(3)

execFileSync(
  ffmpeg,
  [
    '-y', '-ss', start, '-i', source,
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-t', duration,
    '-vf', 'fps=30,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-c:a', 'aac', '-b:a', '96k', '-shortest',
    '-movflags', '+faststart',
    target,
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
)

const framesDir = path.join(outDir, 'frames')
fs.rmSync(framesDir, { recursive: true, force: true })
fs.mkdirSync(framesDir, { recursive: true })
const total = Number(duration)
for (let t = 1; t < total; t += 3) {
  execFileSync(ffmpeg, ['-y', '-ss', String(t), '-i', target, '-frames:v', '1', '-vf', 'scale=1280:-1', path.join(framesDir, `t${String(t).padStart(2, '0')}.jpg`)], {
    stdio: ['ignore', 'ignore', 'ignore'],
  })
}
const probe = (() => {
  try {
    execFileSync(ffmpeg, ['-i', target], { stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    return String(e.stderr)
  }
  return ''
})()
const line = (re) => (probe.match(re) || [''])[0]
console.log(JSON.stringify({ target, sizeMB: (fs.statSync(target).size / 1e6).toFixed(2), duration: line(/Duration: [0-9:.]+/), video: line(/Video: [^\n]+/).slice(0, 110), frames: fs.readdirSync(framesDir).length }, null, 1))
