import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import ts from 'typescript'

const sourceUrl = new URL('../src/utils/googleDocContent.server.ts', import.meta.url)
const source = readFileSync(sourceUrl, 'utf8')
// Supply the module metadata explicitly to the CommonJS test VM.
const testSource = source
  .replace('import.meta.url', JSON.stringify(sourceUrl.href))
  .replace('import.meta.env', 'astroEnv')
const compiled = ts.transpileModule(testSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText
const realRequire = createRequire(import.meta.url)
const blocks = [{ type: 'paragraph', text: 'Verified document content.' }]
function load(mode, fetchBlocks) {
  const timeouts = []
  const exports = {}
  vm.runInNewContext(compiled, {
    exports, URL, AbortController,
    astroEnv: { PROD: mode === 'production' },
    process: { env: { MERKIN_DEV_PREVIEW: mode === 'preview' ? 'true' : '' } },
    console: { warn() {} },
    setTimeout(fn, ms) { timeouts.push(ms); if (ms < 10_000) queueMicrotask(fn); return 1 },
    clearTimeout() {},
    require(name) {
      if (name === '@merkin/docs-editor-bridge') return {
        fetchGoogleDocBlocks: fetchBlocks,
        googleDocBlocksToPlainText: () => 'Verified document content.',
      }
      if (name === 'reading-time') return () => ({ minutes: 1, words: 3 })
      return realRequire(name)
    },
  })
  return { load: exports.loadGoogleDocSnapshot, timeouts }
}
let calls = 0
const cached = load('preview', async () => { calls++; return blocks })
const [a, b] = await Promise.all([cached.load('same'), cached.load('same')])
assert.equal(calls, 1)
assert.equal(a, b)
assert.equal(a.blocks, blocks)
assert.equal(cached.timeouts[0], 30_000)

calls = 0
const retried = load('preview', async () => { if (++calls < 3) throw new Error('Google Docs export failed with 503.'); return blocks })
await retried.load('retry')
assert.equal(calls, 3)
assert.deepEqual(retried.timeouts, [30_000, 1_000, 30_000, 2_000, 30_000])

calls = 0
const failed = load('preview', async () => { calls++; throw new Error('fetch failed') })
await assert.rejects(failed.load('failed'), /fetch failed/)
assert.equal(calls, 3)
await assert.rejects(failed.load('failed'), /fetch failed/)
assert.equal(calls, 6, 'Failures must not poison the cache')

calls = 0
const validation = load('preview', async () => { calls++; return [{ type: 'heading', depth: 1, text: 'Invalid H1' }] })
await assert.rejects(validation.load('invalid'), /contains an H1/)
assert.equal(calls, 1, 'Content errors must not be retried')

calls = 0
const live = load('development', async () => { calls++; return blocks })
await live.load('live')
await live.load('live')
assert.equal(calls, 2, 'Live development must fetch a fresh snapshot')
assert.deepEqual(live.timeouts, [15_000, 15_000])
calls = 0
const liveFailure = load('development', async () => { calls++; throw new Error('fetch failed') })
await assert.rejects(liveFailure.load('live'), /fetch failed/)
assert.equal(calls, 1, 'Live development must surface fetch failures without retries')

calls = 0
const production = load('production', async () => {
  if (++calls === 1) throw new Error('Google Docs export failed with 503.')
  return blocks
})
const [productionA, productionB] = await Promise.all([
  production.load('prod'),
  production.load('prod'),
])
assert.equal(productionA, productionB)
assert.equal(calls, 2, 'Production builds must share one retrying snapshot')
assert.deepEqual(production.timeouts, [15_000, 1_000, 15_000])
console.log('Google Docs tests passed for preview builds, production builds, and live development')
