// Runs every *.test.mjs one after another against a running backend, then cleans up the data they created.
// Usage: npm test   (start the backend first)
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { cleanup, closeDb } from './helpers.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort()
let failed = 0
for (const f of files) {
  console.log(`\n=== ${f}`)
  const r = spawnSync(process.execPath, [path.join(dir, f)], { stdio: 'inherit', cwd: path.join(dir, '..') })
  if (r.status !== 0) failed++
}
await cleanup()
await closeDb()
console.log(failed ? `\n${failed} test file(s) FAILED` : '\nAll test files passed')
process.exit(failed ? 1 : 0)
