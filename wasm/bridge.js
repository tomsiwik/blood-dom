import { Buffer } from 'node:buffer'

// Each UTF-16 code unit needs two input bytes and at most twelve output
// bytes (&nbsp;). Keep one bounded scratch region per module instance.
const chunk = 65536
let encoder

function createEncoder() {
  if (typeof WebAssembly !== 'object') return null
  try {
    const bytes = Buffer.from('WASM_BYTES', 'base64')
    const { exports: api } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
    api.__wasm_call_ctors?.()
    const start = api.blood_alloc(chunk * 14, 16) >>> 0
    if (!start) return null
    const data = Buffer.from(api.memory.buffer)
    const output = start + chunk * 2
    const encode = (input, n) => {
      const size = api.escape_text(input, n, output, 6 * n)
      return data.toString('utf16le', output, output + size)
    }
    let previous = start
    let previousSize = 0
    let escaped
    return text => {
      // Two short inputs fit in the existing input region. Compare all
      // bytes, including lone surrogates, without retaining source strings.
      if (typeof text === 'string' && text.length < chunk / 2) {
        const input = previous === start ? start + chunk : start
        const n = data.write(text, input, chunk, 'utf16le')
        if (n !== text.length * 2) return escapeText(text)
        if (n === previousSize && data.compare(data, previous, previous + n, input, input + n) === 0) {
          return escaped
        }
        escaped = encode(input, n)
        previous = input
        previousSize = n
        return escaped
      }
      previousSize = 0
      escaped = undefined
      let out = ''
      // Leave room for one more code unit so a host that expands lone
      // surrogates cannot silently truncate the end of a full chunk.
      for (let i = 0; i < text.length;) {
        let end = Math.min(i + chunk - 1, text.length)
        if (end < text.length && (text.charCodeAt(end - 1) & 0xfc00) === 0xd800) end--
        const part = text.slice(i, end)
        const n = data.write(part, start, chunk * 2, 'utf16le')
        if (n !== part.length * 2) return escapeText(text)
        out += encode(start, n)
        i = end
      }
      return out
    }
  } catch {
    // Runtimes can disable Wasm compilation, e.g. under a CSP.
    return null
  }
}

function serializeText(text) {
  if (text.length < 512) return escapeText(text)
  if (!/[&<>\u00a0]/.test(text)) return text
  if (encoder === undefined) encoder = createEncoder()
  return encoder ? encoder(text) : escapeText(text)
}
