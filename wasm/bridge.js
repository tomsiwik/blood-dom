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
    return text => {
      let out = ''
      for (let i = 0; i < text.length; i += chunk) {
        const n = data.write(text.slice(i, i + chunk), start, chunk * 2, 'utf16le')
        const size = api.escape_text(start, n, start + n, 6 * n)
        out += data.toString('utf16le', start + n, start + n + size)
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
