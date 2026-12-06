// Runs every *.e2e.mjs in order, then deletes the data they created.
// Needs: backend running, `npm run dev` running (port 5180 by default, set SITE_URL otherwise), and Google Chrome.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { cleanup, closeDb } from '../../../backend/tests/helpers.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
let failed = 0
for (const f of readdirSync(dir).filter((x) => x.endsWith('.e2e.mjs')).sort()) {
  console.log(`\n=== ${f}`)
  if (spawnSync(process.execPath, [path.join(dir, f)], { stdio: 'inherit' }).status !== 0) failed++
}
await cleanup()
await closeDb()
console.log(failed ? `\n${failed} e2e file(s) FAILED` : '\nAll e2e files passed')
process.exit(failed ? 1 : 0)
