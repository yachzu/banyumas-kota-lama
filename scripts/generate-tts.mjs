// Generate TTS audio from content/*.md using Gemini 3.8 TTS.
// Usage: GEMINI_API_KEY=... node scripts/generate-tts.mjs
// Existing files are skipped, so this is safe to re-run after quota resets.
import fs from 'node:fs'
import path from 'node:path'
import lamejs from '@breezystack/lamejs'

const root = path.resolve(import.meta.dirname, '..')
const config = JSON.parse(fs.readFileSync(path.join(root, 'content/tts.config.json'), 'utf8'))
const apiKey = process.env.GEMINI_API_KEY
if (!apiKey) throw Error('GEMINI_API_KEY belum diset')

const umkm = ['roti-mruyung-guesthouse-cafe', 'kumala-coffee-eatery-store', 'foto-sewa-baju-adat-banyumas']
const slugs = fs.readdirSync(path.join(root, 'content')).filter((d) =>
  fs.existsSync(path.join(root, 'content', d, 'narasi')),
)
const jobs = []
for (const code of ['id', 'en']) for (const slug of slugs) jobs.push({ code, slug })
for (const slug of umkm) jobs.push({ code: 'jp', slug })

const encoder = new lamejs.Mp3Encoder(1, config.sample_rate, config.bitrate)

function wavToMp3(wav) {
  let offset = 12
  let pcm = null
  while (offset + 8 <= wav.length) {
    const id = wav.subarray(offset, offset + 4).toString()
    const size = wav.readUInt32LE(offset + 4)
    if (id === 'data') { pcm = wav.subarray(offset + 8, offset + 8 + size); break }
    offset += 8 + size + (size % 2)
  }
  if (!pcm) throw Error('chunk data WAV tidak ditemukan')
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2)
  const parts = []
  for (let i = 0; i < samples.length; i += 1152) {
    const encoded = encoder.encodeBuffer(samples.subarray(i, i + 1152))
    if (encoded.length) parts.push(Buffer.from(encoded))
  }
  const tail = encoder.flush()
  if (tail.length) parts.push(Buffer.from(tail))
  return Buffer.concat(parts)
}

function audioFrom(json) {
  const walk = (node) => {
    if (!node || typeof node !== 'object') return null
    if (node.type === 'audio' && node.data) return node
    for (const value of Object.values(node)) {
      const found = walk(value)
      if (found) return found
    }
    return null
  }
  return walk(json)
}

let model = process.env.TTS_MODEL || config.model
let switched = false
let done = 0
const pending = []

for (let i = 0; i < jobs.length; i++) {
  const { code, slug } = jobs[i]
  const source = path.join(root, 'content', slug, 'narasi', `${code}-${slug}.md`)
  const target = path.join(root, 'app/frontend/public/assets/audio', slug, `${code}-${slug}.mp3`)
  if (fs.existsSync(target)) { done++; continue }

  let retries = 0
  let body = {
    model,
    input: [{
      type: 'user_input',
      content: [{
        type: 'text',
        text: fs.readFileSync(source, 'utf8'),
        annotations: [{ type: 'speech_metadata', style: config.voices[code].style }],
      }],
    }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: config.voices[code].id }] },
  }

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await response.json()
    if (json.error) throw Error(JSON.stringify(json.error))
    const audio = audioFrom(json)
    if (!audio) throw Error('audio tidak ditemukan dalam response')
    fs.writeFileSync(target, wavToMp3(Buffer.from(audio.data, 'base64')))
    done++
    console.log(`OK ${i + 1}/${jobs.length} ${code}/${slug}`)
  } catch (error) {
    const message = String(error)
    if (message.includes('requests per minute') && retries < 3) {
      retries++
      await new Promise((resolve) => setTimeout(resolve, 21000))
      i--
    } else if ((message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) && !switched) {
      model = config.fallback_model
      body = { ...body, model }
      switched = true
      console.log(`kuota habis, pindah ke ${model}`)
      i--
    } else if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      console.log('kuota kedua model habis, menghentikan generate')
      pending.push(...jobs.slice(i).map((job) => `${job.code}/${job.slug}`))
      i = jobs.length
      break
    } else {
      pending.push(`${code}/${slug}: ${message.slice(0, 120)}`)
    }
  }

  if ((i + 1) % 3 === 0) await new Promise((resolve) => setTimeout(resolve, 21000))
}

console.log(`Selesai: ${done}/${jobs.length}`)
if (pending.length) console.log('Gagal/pending:\n' + pending.join('\n'))
