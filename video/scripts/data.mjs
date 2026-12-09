// Gathers the voice's word timings and the recordings' labels and marks into src/data.json,
// which the composition imports (Remotion has no file system at render time).
import fs from 'node:fs'
import path from 'node:path'
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const read = (dir, suffix) => Object.fromEntries(
  fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(suffix)).map((f) => [f.slice(0, -suffix.length), JSON.parse(fs.readFileSync(path.join(ROOT, dir, f), 'utf8'))]),
)
const data = { words: read('public/vo', '.words.json'), clips: read('public/rec', '.json') }
fs.writeFileSync(path.join(ROOT, 'src', 'data.json'), JSON.stringify(data))
console.log('words:', Object.keys(data.words).join(' '), '| clips:', Object.keys(data.clips).join(' '))
