# blood-dom

A performance fork of Happy DOM 21.0.4 for JavaScript test runners. It supplies the same public exports and TypeScript declarations. The build starts from the pinned Happy DOM package. There is no runtime dependency on Happy DOM or a local Blood installation.

```sh
npm install --save-dev blood-dom
```

```js
import { Window } from 'blood-dom'

const window = new Window({ url: 'https://example.test/' })
try {
  const { document } = window
  document.body.innerHTML = '<button>Save</button>'
  document.querySelector('button').click()
} finally {
  window.close()
}
```

For runners that resolve the package name `happy-dom`, install it under that name instead.

```sh
npm install --save-dev happy-dom@npm:blood-dom
```

Use the runner's existing `happy-dom` environment setting. Bloodtest 0.3.0's pure BloodJS engine can import `Window` directly. Its static Vitest config reader can reject the environment setting. An npm alias does not change the runner's config parser.

As with Happy DOM, run trusted inputs only. A window is not a security sandbox.

## What changes

The Blood compiler pass generates per-node query caches that allocate each map on first use. It makes `querySelectorAll()` append matches to one array per selector group, avoiding repeated copies across sibling branches. For a single group, `querySelector()` skips building document position strings. The compiler also packs the CSS property and public suffix tables for deferred initialization and binds window methods without copying descriptors twice. esbuild combines the implementation into one module while preserving constructor names. The original deep imports share the same classes and symbols.

Long HTML text containing special characters goes through a Blood WebAssembly encoder. It scans four UTF-16 code units per 64-bit word and keeps surrogate pairs together at chunk boundaries. For inputs of 512 to 32,767 code units, the encoder remembers one output offset in its scratch buffer. If the bytes before that point still match, only the tail needs escaping. If every byte matches, it reuses the escaped string. It retains no DOM nodes. The original encoder handles short text, runtimes that expand isolated surrogates and environments that disable WebAssembly. The Wasm module is embedded and loads on demand.

## Development

Use Node 24, pnpm 10.33.0, Blood 0.0.28, Clang and a matching `wasm-ld` from LLD. The Node and Blood versions are in `mise.toml`. Set `BLOOD_CC` and `BLOOD_WASM_LD` if your tools have versioned names.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm test
pnpm bench
```

The test command checks the release API and tables, verifies a pinned upstream archive and runs the unmodified upstream tests against the compiled modules. The source suite uses the upstream source version file. The package check compares the shipping user agent to the npm release. The benchmark reports medians across eight fresh Node processes per library. It times imports separately from window creation, serialization and DOM updates.

## Releases

Add a changeset with `pnpm exec changeset`. Merging into `main` runs CI and updates the Version Packages PR. Merging that PR triggers the release workflow, which checks and packs the package before a separate job in the `npm` environment publishes it with OIDC and creates the GitHub release and tag.

The first publication requires an authenticated npm maintainer. From the tested 0.0.0 checkout, `pnpm publish:once --dry-run` previews the bootstrap. `pnpm publish:once` puts that build under the `bootstrap` tag and authorizes `tomsiwik/blood-dom`'s `release.yml` workflow. Subsequent releases use the workflow.

## License

The additions use [MIT + No Capture](LICENSE). See [NOTICE](NOTICE) for Happy DOM, Blood and the Public Suffix List.
