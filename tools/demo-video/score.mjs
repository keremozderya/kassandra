// Kassandra demo videosu için müzik ve ses efektleri. Hazır kayıt ya da örnek kullanılmaz;
// bütün sesler burada sentezlenir (toplamalı sentez, basit yankı) ve videonun zaman çizelgesine oturtulur.
// Kullanım: node score.mjs <timeline.json> <çıktı.wav>
import fs from 'node:fs'

const timeline = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const OUT = process.argv[3]
const at = (name, nth = 0) => timeline.timeline.filter((e) => e.name === name)[nth].t / 1000
const ticks = timeline.timeline.filter((e) => e.name === 'tick').map((e) => e.t / 1000)

const T = { cut: at('cut'), lamps: at('lamps'), problem: at('problem'), kass: at('kassandra'), demo: at('demo'), alarm: at('alarm'), ret: at('ret'), kesinti: at('kesinti'), kapandi: at('kapandi'), closing: at('closing'), end: at('end') }
const SR = 44100
const LEN = Math.ceil((T.end + 0.3) * SR)
const dryL = new Float32Array(LEN), dryR = new Float32Array(LEN) // yankıya girmeyen (efektler)
const wetL = new Float32Array(LEN), wetR = new Float32Array(LEN) // yankıya giren (müzik)
const TAU = Math.PI * 2
const midi = (n) => 440 * 2 ** ((n - 69) / 12)
let seed = 7
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1

function add(bufL, bufR, t0, dur, pan, fn) {
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(LEN, Math.ceil((t0 + dur) * SR))
  const gl = Math.cos(((pan + 1) / 4) * Math.PI), gr = Math.sin(((pan + 1) / 4) * Math.PI)
  for (let i = i0; i < i1; i++) {
    const v = fn((i - i0) / SR)
    bufL[i] += v * gl
    bufR[i] += v * gr
  }
}

/** Keçe çekiçli piyano: hafif uyumsuz kısmi sesler, üst kısmiler çabuk söner. */
function piano(t0, note, amp = 0.2, pan = 0) {
  const f = midi(note), dur = 6
  const partials = []
  for (let n = 1; n <= 7; n++) {
    const fn = f * n * Math.sqrt(1 + 0.00035 * n * n)
    if (fn > 9000) break
    partials.push({ w: TAU * fn, a: amp / n ** 1.55, d: 2.6 / n ** 0.75, ph: rnd() * 0.3 })
  }
  add(wetL, wetR, t0, dur, pan, (t) => {
    const attack = Math.min(1, t / 0.012)
    let v = 0
    for (const p of partials) v += p.a * Math.exp(-t / p.d) * Math.sin(p.w * t + p.ph)
    return v * attack
  })
}

/** Yaylı benzeri zemin: hafif akortsuz iki katman, yavaş giriş ve çıkış. */
function pad(t0, dur, notes, amp = 0.05, attack = 2.2, release = 2.8) {
  for (const [k, note] of notes.entries()) {
    const f = midi(note)
    for (const [d, pan] of [[-5, -0.6], [6, 0.6]]) {
      const fd = f * 2 ** (d / 1200)
      const lfo = 0.13 + 0.05 * k
      const ph = rnd() * TAU
      add(wetL, wetR, t0, dur + release, pan, (t) => {
        const env = Math.min(1, t / attack) * (t > dur ? Math.max(0, 1 - (t - dur) / release) : 1)
        const sway = 1 + 0.12 * Math.sin(TAU * lfo * t + ph)
        const w = TAU * fd * t
        return amp * env * sway * (Math.sin(w) + 0.42 * Math.sin(2 * w + 0.4) + 0.2 * Math.sin(3 * w) + 0.09 * Math.sin(4 * w + 1.1))
      })
    }
  }
}

/** Derin, sabit alt ses. */
function drone(t0, dur, note, amp = 0.09, attack = 3, release = 1.5) {
  const f = midi(note)
  add(wetL, wetR, t0, dur + release, 0, (t) => {
    const env = Math.min(1, t / attack) * (t > dur ? Math.max(0, 1 - (t - dur) / release) : 1)
    return amp * env * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 1.5 * t + 0.7))
  })
}

/** Çan: uyumsuz kısmiler, uzun söniş. */
function bell(t0, note, amp = 0.05, pan = 0, buf = [wetL, wetR]) {
  const f = midi(note)
  const parts = [[1, 1, 2.4], [2.76, 0.45, 1.3], [5.4, 0.22, 0.7], [8.93, 0.1, 0.4]]
  add(buf[0], buf[1], t0, 4, pan, (t) => {
    let v = 0
    for (const [r, a, d] of parts) v += a * Math.exp(-t / d) * Math.sin(TAU * f * r * t)
    return amp * v * Math.min(1, t / 0.004)
  })
}

/** Kısa, yumuşak nabız: "saniyede bir ölçüm". */
function pulse(t0, note, amp = 0.035, pan = 0) {
  const f = midi(note)
  add(wetL, wetR, t0, 0.7, pan, (t) => amp * Math.exp(-t / 0.16) * Math.min(1, t / 0.006) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t)))
}

/** Saat tıkı: kısa, süzülmüş gürültü ve tahta benzeri bir ton. */
function tick(t0, amp = 0.16, pan = 0) {
  let lp = 0
  add(dryL, dryR, t0, 0.09, pan, (t) => {
    lp += 0.45 * (rnd() - lp)
    return amp * Math.exp(-t / 0.012) * (lp * 0.9 + 0.55 * Math.sin(TAU * 1450 * t) * Math.exp(-t / 0.006))
  })
}

/** Düz ton bip (alarm, uyarı). */
function beep(t0, freq, dur, amp = 0.07, pan = 0) {
  add(dryL, dryR, t0, dur, pan, (t) => {
    const env = Math.min(1, t / 0.008) * Math.min(1, (dur - t) / 0.03)
    return amp * env * (Math.sin(TAU * freq * t) + 0.18 * Math.sin(TAU * 2 * freq * t))
  })
}

/** Alçak, boğuk vuruş (ret). */
function thud(t0, freq = 70, amp = 0.3) {
  add(dryL, dryR, t0, 0.5, 0, (t) => amp * Math.exp(-t / 0.11) * Math.sin(TAU * (freq + 40 * Math.exp(-t / 0.03)) * t))
}

/** Süpürme gürültüsü (üstünü çizme). */
function swipe(t0, dur = 0.5, amp = 0.05) {
  let lp = 0
  add(dryL, dryR, t0, dur, 0, (t) => {
    const k = 0.05 + 0.5 * (t / dur)
    lp += k * (rnd() - lp)
    return amp * Math.sin((Math.PI * t) / dur) * lp
  })
}

// ------------------------------------------------------------------ 1) Açılış: Amasra (0 – kesme)
drone(0.2, T.cut - 0.25, 26, 0.11, 2.5, 0.01) // D1
drone(0.2, T.cut - 0.25, 38, 0.05, 3.5, 0.01) // D2
pad(1.2, T.cut - 1.3, [50, 57], 0.022, 3, 0.01) // D3 A3, çok geride
piano(1.05, 62, 0.16, -0.15) // D4: saat belirir
piano(2.05, 65, 0.12, 0.15) // F4: "Metan alarmı"
beep(2.0, 1318.5, 0.11, 0.028, 0.3)
beep(3.0, 1318.5, 0.11, 0.028, 0.3)
beep(4.0, 1318.5, 0.11, 0.028, 0.3)
const descent = [69, 67, 65, 64] // A4 G4 F4 E4: her dakika bir basamak aşağı
ticks.forEach((t, i) => {
  tick(t, 0.17)
  if (descent[i] !== undefined) piano(t + 0.02, descent[i] - 12, 0.15, i % 2 ? 0.2 : -0.2)
})
// 18:09'dan kesmeye kadar gergin, yükselen tıklar
for (let t = ticks[ticks.length - 1] + 0.5, gap = 0.36; t < T.cut - 0.05; t += gap, gap *= 0.86) tick(t, 0.1)

// ------------------------------------------------------------------ 2) Anma (ışıklar – sorun)
const lampsEnd = T.problem
pad(T.lamps + 0.05, lampsEnd - T.lamps - 0.4, [50, 53, 57, 64], 0.034, 2.6, 2.2) // Dm(add9)
drone(T.lamps + 0.1, lampsEnd - T.lamps - 0.3, 38, 0.06, 2.5, 2)
const lampScale = [81, 86, 84, 89, 81, 88, 84, 86, 77, 81, 84] // re minör, yüksek
for (let k = 0; k < 11; k++) bell(T.lamps + 0.1 + k * 0.208, lampScale[k], 0.021, k % 2 ? 0.5 : -0.5) // 43 ışık, dörtte bir çan
piano(T.lamps + 2.75, 38, 0.2, 0) // "43 madenci": D2
piano(T.lamps + 2.78, 50, 0.13, 0)
piano(T.lamps + 3.3, 65, 0.13, -0.2) // F4
piano(T.lamps + 4.15, 64, 0.12, 0.2) // E4
piano(T.lamps + 5.0, 62, 0.14, 0) // D4

// ------------------------------------------------------------------ 3) Sorun ve fikir (sorun – demo)
pad(T.problem + 0.1, 3.7, [46, 50, 53, 57], 0.03, 1.8, 2.2) // Bbmaj7: soru
pad(T.problem + 3.9, T.kass - T.problem - 4.1, [43, 46, 50, 55], 0.03, 1.6, 1.6) // Gm: "İşletme" satırları
piano(T.problem + 0.25, 58, 0.11, -0.2)
piano(T.problem + 1.1, 62, 0.11, 0.1)
piano(T.problem + 2.0, 65, 0.12, 0.25)
for (const [i, dt] of [4.0, 4.65, 5.3].entries()) tick(T.problem + dt, 0.13, (i - 1) * 0.3) // üç satır
swipe(T.problem + 6.45, 0.55, 0.06) // üstünü çizme
pad(T.kass + 0.1, T.demo - T.kass + 0.6, [41, 48, 53, 57, 60], 0.034, 1.1, 2.4) // Fmaj: Kassandra
bell(T.kass + 0.2, 81, 0.06, 0) // A5 ping
piano(T.kass + 0.22, 53, 0.15, 0)
piano(T.kass + 0.85, 72, 0.12, 0.2) // C5
piano(T.kass + 1.85, 77, 0.12, -0.2) // F5

// ------------------------------------------------------------------ 4) Demo (demo – kapanış): geride kalan zemin
const stopAt = T.ret + 4.6 // benzetim durdurulur
const resumeAt = T.kesinti + 2.9 // benzetim yeniden başlar
pad(T.demo + 0.3, T.alarm - T.demo - 0.4, [38, 50, 57, 64], 0.022, 2.2, 1.6) // Dm9: normal
pad(T.alarm, stopAt - T.alarm, [34, 46, 53, 56], 0.026, 0.9, 1.8) // Bb7: alarm, gergin
pad(stopAt + 0.2, resumeAt - stopAt - 0.2, [38, 57], 0.014, 2, 1.5) // boşluk: neredeyse sessiz
pad(resumeAt, T.kapandi - resumeAt, [41, 48, 53, 57], 0.024, 1.6, 1.6) // F: veri döndü
pad(T.kapandi, T.closing - T.kapandi + 0.3, [46, 53, 58, 62], 0.028, 1.2, 2.2) // Bb: kapandı
// Saniyelik nabız: benzetim veri gönderirken çalar, sensör susunca kesilir.
const pulseNotes = [62, 69, 65, 69]
let beat = 0
for (let t = T.demo + 0.5; t < T.closing - 0.4; t += 1.0, beat++) {
  if (t > stopAt && t < resumeAt) continue
  const alarmOn = t >= T.alarm && t < stopAt
  pulse(t, pulseNotes[beat % 4] + (alarmOn ? 1 : 0) * (beat % 2 ? 0 : 0), alarmOn ? 0.03 : 0.036, beat % 2 ? 0.25 : -0.25)
}
beep(T.alarm + 0.05, 880, 0.14, 0.06) // eşik aşıldı: iki bip
beep(T.alarm + 0.33, 880, 0.14, 0.06)
thud(T.ret + 0.05, 72, 0.3) // ret
beep(T.ret + 0.05, 196, 0.16, 0.07)
beep(T.ret + 0.24, 155.6, 0.24, 0.07)
beep(T.kesinti + 0.05, 660, 0.16, 0.05) // kesinti bildirildi
bell(T.kapandi + 0.05, 77, 0.07, -0.3) // kapandı: yükselen üç çan
bell(T.kapandi + 0.21, 81, 0.07, 0)
bell(T.kapandi + 0.37, 84, 0.08, 0.3)

// ------------------------------------------------------------------ 5) Kapanış
pad(T.closing + 0.1, T.end - T.closing - 2.6, [41, 48, 53, 57, 60], 0.04, 1.6, 2.6) // F majör
drone(T.closing + 0.1, T.end - T.closing - 2.4, 29, 0.07, 2, 2.4) // F1
piano(T.closing + 0.3, 69, 0.16, -0.15) // A4: iddianın ilk satırı
piano(T.closing + 1.2, 72, 0.16, 0.15) // C5: ikinci satır
piano(T.closing + 2.1, 77, 0.15, 0) // F5
piano(T.closing + 3.45, 67, 0.12, -0.2) // G4: sınırlar
piano(T.closing + 4.95, 65, 0.14, 0.1) // F4: adresler
piano(T.closing + 4.97, 53, 0.13, 0)
piano(T.closing + 7.2, 41, 0.14, 0) // F2: son

// ------------------------------------------------------------------ yankı (Schroeder: 4 tarak + 2 tümgeçiren)
function reverb(input, combs, allpasses, feedback, damp) {
  const out = new Float32Array(LEN)
  for (const len of combs) {
    const buf = new Float32Array(len)
    let idx = 0, store = 0
    for (let i = 0; i < LEN; i++) {
      const y = buf[idx]
      store = y * (1 - damp) + store * damp
      buf[idx] = input[i] + store * feedback
      out[i] += y
      if (++idx >= len) idx = 0
    }
  }
  for (const len of allpasses) {
    const buf = new Float32Array(len)
    let idx = 0
    for (let i = 0; i < LEN; i++) {
      const b = buf[idx], x = out[i]
      out[i] = -x + b
      buf[idx] = x + b * 0.5
      if (++idx >= len) idx = 0
    }
  }
  return out
}
const revL = reverb(wetL, [1557, 1617, 1491, 1422, 1277, 1356], [225, 556, 441], 0.86, 0.28)
const revR = reverb(wetR, [1580, 1640, 1514, 1445, 1300, 1379], [248, 579, 464], 0.86, 0.28)

const L = new Float32Array(LEN), R = new Float32Array(LEN)
for (let i = 0; i < LEN; i++) {
  L[i] = wetL[i] * 0.8 + revL[i] * 0.05 + dryL[i]
  R[i] = wetR[i] * 0.8 + revR[i] * 0.05 + dryR[i]
}

// 18:09'dan sonraki sert kesme: yankı kuyruğu dahil mutlak sessizlik, ışıklarla birlikte yumuşak dönüş.
const cut0 = Math.floor(T.cut * SR), cut1 = Math.floor((T.lamps + 0.05) * SR)
for (let i = cut0; i < cut1; i++) L[i] = R[i] = 0
for (let i = cut1; i < Math.min(LEN, cut1 + SR * 1.2); i++) {
  const g = (i - cut1) / (SR * 1.2)
  L[i] *= g
  R[i] *= g
}
// Giriş ve çıkış.
for (let i = 0; i < SR * 0.4; i++) { L[i] *= i / (SR * 0.4); R[i] *= i / (SR * 0.4) }
const fade0 = Math.floor((T.end - 2.4) * SR), fade1 = Math.floor(T.end * SR)
for (let i = fade0; i < LEN; i++) {
  const g = i >= fade1 ? 0 : (1 - (i - fade0) / (fade1 - fade0)) ** 2
  L[i] *= g
  R[i] *= g
}

// Yumuşak sınırlama ve seviye: tepe -1,5 dBFS.
let peak = 0
for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
const gain = 0.84 / peak
const stats = { rms: 0, peak: 0, silentGapPeak: 0 }
const pcm = Buffer.alloc(44 + LEN * 4)
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + LEN * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16)
pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28)
pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(LEN * 4, 40)
for (let i = 0; i < LEN; i++) {
  const l = Math.tanh(L[i] * gain * 1.05) / 1.05, r = Math.tanh(R[i] * gain * 1.05) / 1.05
  pcm.writeInt16LE(Math.round(l * 32767), 44 + i * 4)
  pcm.writeInt16LE(Math.round(r * 32767), 46 + i * 4)
  stats.rms += l * l + r * r
  stats.peak = Math.max(stats.peak, Math.abs(l), Math.abs(r))
  if (i >= cut0 && i < cut1) stats.silentGapPeak = Math.max(stats.silentGapPeak, Math.abs(l), Math.abs(r))
}
fs.writeFileSync(OUT, pcm)
const db = (v) => (20 * Math.log10(v)).toFixed(1)
// Bölüm bölüm ortalama seviye (dBFS): müzik demoda geride mi, açılış ve kapanışta önde mi.
const section = (a, b) => {
  let s = 0, n = 0
  for (let i = Math.floor(a * SR); i < Math.min(LEN, Math.floor(b * SR)); i++, n++) { const l = pcm.readInt16LE(44 + i * 4) / 32768, r = pcm.readInt16LE(46 + i * 4) / 32768; s += l * l + r * r }
  return db(Math.sqrt(s / (2 * n)))
}
console.log(JSON.stringify({
  seconds: (LEN / SR).toFixed(2), peakDb: db(stats.peak), rmsDb: db(Math.sqrt(stats.rms / (2 * LEN))), silentGapPeak: stats.silentGapPeak,
  sections: { acilis: section(0.5, T.cut), sessizlik: stats.silentGapPeak === 0 ? '-inf' : section(T.cut, T.lamps), anma: section(T.lamps + 1, T.problem), sorun: section(T.problem, T.demo), demoNormal: section(T.demo + 1, T.alarm), demoAlarm: section(T.alarm, stopAt), demoBosluk: section(stopAt + 1, resumeAt - 0.3), demoSon: section(resumeAt, T.closing), kapanis: section(T.closing + 1, T.end - 2.5) },
}, null, 1))
