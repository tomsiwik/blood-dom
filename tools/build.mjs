import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, relative, resolve } from 'node:path'
import { build } from 'esbuild'
import * as upstream from 'happy-dom'
import css from 'happy-dom/lib/css/declaration/CSSPropertyList.js'
import suffixes from 'happy-dom/lib/cookie/PublicSuffixList.js'

const input = dirname(fileURLToPath(import.meta.resolve('happy-dom')))
const output = resolve('lib')
rmSync(output, { recursive: true, force: true })
mkdirSync(output)
mkdirSync('.build', { recursive: true })
writeFileSync('.build/tables.json', JSON.stringify({
  ...css,
  exact: [...suffixes.exact],
  wildcard: [...suffixes.wildcard],
  exception: [...suffixes.exception]
}))
// BloodJS implements scalar Wasm. Keep one portable module for all engines.
execFileSync('blood', ['build', '--target', 'wasm32', '--emit', 'cdylib', '--opt', '3', '-o', '../.build/markup.wasm'],
  { cwd: 'wasm', stdio: 'inherit', env: { ...process.env, BLOOD_CPU: '-mno-simd128' } })
execFileSync('blood', ['run'], { cwd: 'compiler', stdio: 'inherit' })

// Deep imports and the public entry must share the very same constructors.
// Keep the original module paths as thin re-exports of one implementation.
const modules = ['export * from "./index.js"']
for (const path of readdirSync(input, { recursive: true }).sort()) {
  if (!path.endsWith('.js') && !path.endsWith('.d.ts')) continue
  const source = readFileSync(resolve(input, path), 'utf8')
  const target = resolve(output, path)
  mkdirSync(dirname(target), { recursive: true })
  if (path.endsWith('.d.ts')) {
    writeFileSync(target, source.replace(/\/\/# sourceMappingURL=.*/, ''))
    continue
  }
  const bundle = './' + relative(dirname(target), resolve(output, 'runtime.js'))
  if (path === 'version.js') {
    writeFileSync(target, source)
  } else if (path === 'index.js') {
    writeFileSync(target, `export { ${Object.keys(upstream).join(', ')} } from "${bundle}"\n`)
  } else if (path === 'PropertySymbol.js') {
    writeFileSync(target, `import { PropertySymbol } from "${bundle}"\nexport const { ${Object.keys(upstream.PropertySymbol).join(', ')} } = PropertySymbol\n`)
  } else if (/^export \{\};/m.test(source)) {
    writeFileSync(target, 'export {}\n')
  } else {
    const name = source.match(/^export (?:class (\w+)|default\b)/m)
    if (!name) throw Error(`Unknown exports in ${path}`)
    const key = name[1] ?? 'default'
    const id = 'module' + modules.length
    modules.push(`export { ${key} as ${id} } from "./${path}"`)
    writeFileSync(target, `export { ${id} as ${key} } from "${bundle}"\n`)
  }
}

await build({
  stdin: { contents: modules.join('\n'), resolveDir: input },
  outfile: 'lib/runtime.js',
  platform: 'node',
  target: 'es2022',
  format: 'esm',
  bundle: true,
  packages: 'external',
  keepNames: true,
  minifyIdentifiers: true,
  minifyWhitespace: true,
  plugins: [{
    name: 'blood',
    setup(builder) {
      // Upstream replaces this module at release time.
      builder.onResolve({ filter: /^\.\.\/version\.js$/ }, () => ({
        path: './version.js', external: true
      }))
      builder.onLoad({ filter: /\/(Node|QuerySelector|BrowserWindow|PublicSuffixList|CSSPropertyList|XMLEncodeUtility)\.js$/ }, ({ path }) => ({
        contents: readFileSync(resolve('.build', basename(path)), 'utf8'),
        resolveDir: dirname(path)
      }))
    }
  }]
})
writeFileSync('lib/cookie/PublicSuffixList.ts.txt', readFileSync('node_modules/happy-dom/src/cookie/PublicSuffixList.ts'))
