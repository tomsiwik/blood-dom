import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import * as upstream from 'happy-dom'
import * as dom from '../lib/index.js'
import Node from '../lib/nodes/node/Node.js'
import suffixes from 'happy-dom/lib/cookie/PublicSuffixList.js'
import compiledSuffixes from '../lib/cookie/PublicSuffixList.js'
import css from 'happy-dom/lib/css/declaration/CSSPropertyList.js'
import compiledCss from '../lib/css/declaration/CSSPropertyList.js'
import originalEncoder from 'happy-dom/lib/utilities/XMLEncodeUtility.js'
import encoder from '../lib/utilities/XMLEncodeUtility.js'

assert.deepEqual(Object.keys(dom), Object.keys(upstream))
assert.equal(Node, dom.Node)
for (const [key, value] of Object.entries(upstream)) {
  assert.equal(typeof dom[key], typeof value, key)
  if (typeof value === 'function') assert.equal(dom[key].name, value.name, key)
}
for (const key of Object.keys(suffixes)) assert.deepEqual(compiledSuffixes[key], suffixes[key])
for (const key of Object.keys(css)) assert.deepEqual(Object.entries(compiledCss[key]), Object.entries(css[key]))
const before = new upstream.Window()
const after = new dom.Window()
assert.equal(after.navigator.userAgent, before.navigator.userAgent)
assert.equal(Object.freeze(after.document.createElement('span')).querySelector('p'), null)
for (const key of Object.keys(before)) {
  if (typeof before[key] === 'function') assert.equal(after[key].name, before[key].name, key)
}
before.close()
after.close()
console.log(`Matched ${Object.keys(dom).length} exports, Window constructors, user agent, CSS and public suffix tables`)
// Include both sides of the Wasm threshold and a surrogate pair split across chunks.
const input = 'a'.repeat(65534) + '😃\ud800<\u00a0&>'.repeat(20000)
for (const length of [511, 512, 513, 32767, 32768, 32769, 65534, 65535, 65536, 65537, input.length]) {
  const text = '<' + input.slice(1, length)
  assert.equal(encoder.encodeTextContent(text), originalEncoder.encodeTextContent(text))
}
console.log('Matched text escaping at the Wasm threshold and across UTF-16 chunk boundaries')
if (process.argv.includes('--package')) process.exit(0)

// The suite reads fixtures relative to cwd. Mirror its package layout and
// source version, keeping the published version module in lib untouched.
const commit = 'fd163520b74d9fa146be91f7b4e4f46d6cccbe13'
const archive = resolve('.build/upstream.tgz')
const cwd = resolve('.build/upstream')
mkdirSync('.build', { recursive: true })
execFileSync('curl', ['-fsSL', '--retry', '3', '-o', archive,
  'https://codeload.github.com/capricorn86/happy-dom/tar.gz/' + commit])
assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'),
  '3b4b6707f26f0f21297976f992a6fa2521435b57ea0bb8e40094eb58df293e4f')
rmSync(cwd, { force: true, recursive: true })
mkdirSync(cwd)
const pkg = `happy-dom-${commit}/packages/happy-dom`
execFileSync('tar', ['-xzf', archive, '--strip-components=3', `${pkg}/test`, `${pkg}/vitest.config.ts`], { cwd })
assert.equal(readdirSync(cwd + '/test', { recursive: true }).filter(f => f.endsWith('.test.ts')).length, 304)
cpSync('lib', cwd + '/src', { recursive: true })
copyFileSync('node_modules/happy-dom/src/version.ts', cwd + '/src/version.js')
process.env.CI = 'true'
execFileSync(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', '--maxWorkers=4', ...process.argv.slice(2)],
  { cwd, stdio: 'inherit' })
