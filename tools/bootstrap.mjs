import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const registry = 'https://registry.npmjs.org/'
const { version, name } = JSON.parse(readFileSync('package.json'))
const dry = process.argv[2] === '--dry-run'
if (name !== 'blood-dom' || version !== '0.0.0' || process.argv.length !== (dry ? 3 : 2)) {
  throw Error('Run pnpm publish:once [--dry-run] from the initial blood-dom@0.0.0 checkout.')
}
const npm = (...args) => execFileSync('npm', [...args, '--registry', registry], { stdio: 'inherit' })
const response = await fetch(registry + name)
const flags = dry ? ['--dry-run'] : []
if (!dry) npm('whoami')
if (response.status === 404) {
  npm('publish', '--access', 'public', '--tag', 'bootstrap', ...flags)
} else if (response.ok) {
  const pkg = await response.json()
  if (!pkg.versions['0.0.0'] || pkg.repository?.url !== 'git+https://github.com/tomsiwik/blood-dom.git') {
    throw Error('Unexpected package on npm')
  }
} else {
  throw Error(`npm returned HTTP ${response.status}`)
}
npm('trust', 'github', name, '--repo', 'tomsiwik/blood-dom', '--file', 'release.yml',
  '--env', 'npm', '--allow-publish', '--yes', ...flags)
