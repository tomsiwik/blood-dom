import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const library = process.argv[2]
if (library) {
  const start = performance.now()
  const { Window } = await import(library)
  const loaded = performance.now()
  const window = new Window()
  const ready = performance.now()
  const body = window.document.body
  const dense = 'one < two & three > four\u00a0'.repeat(256)
  body.textContent = dense
  const expected = 'one &lt; two &amp; three &gt; four&nbsp;'.repeat(256)
  assert.equal(body.innerHTML, expected)
  const textStart = performance.now()
  for (let i = 0; i < 128; i++) assert.equal(body.innerHTML.length, expected.length)
  const textEnd = performance.now()
  for (let i = 0; i < 100; i++) {
    body.innerHTML = '<section><button class="save">Save</button></section>'
    const button = body.querySelector('section > .save')
    button.addEventListener('click', () => button.remove())
    button.click()
    assert.equal(body.querySelector('.save'), null)
  }
  const end = performance.now()
  window.close()
  console.log(JSON.stringify([loaded - start, ready - loaded, textEnd - textStart, end - textEnd]))
} else {
  const packages = ['happy-dom', '../lib/index.js']
  const rows = new Map(packages.map(name => [name, []]))
  for (let round = 0; round < 8; round++) {
    for (const name of round % 2 ? [...packages].reverse() : packages) {
      const result = execFileSync(process.execPath, [fileURLToPath(import.meta.url), name])
      rows.get(name).push(JSON.parse(result))
    }
  }
  console.log('Node', process.version, 'median ms across 8 fresh processes per package')
  console.log('package\timport\tfirst Window\t128 serializations\t100 DOM updates')
  for (const [name, samples] of rows) {
    const medians = samples[0].map((_, i) => {
      const column = samples.map(row => row[i]).sort((a, b) => a - b)
      return ((column[3] + column[4]) / 2).toFixed(2)
    })
    console.log(name === 'happy-dom' ? name : 'blood-dom', ...medians)
  }
}
