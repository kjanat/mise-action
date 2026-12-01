import assert from 'node:assert/strict'
import { access, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { runInstallationWithRetries } from '../src/install-retry.ts'

test('default attempts preserve the first download path and isolate each retry', async () => {
  const directories = []
  const delays = []
  const warnings = []
  const result = await runInstallationWithRetries('', async directory => {
    directories.push(directory)
    if (directory) {
      assert.deepEqual(await readdir(directory), [])
      await writeFile(path.join(directory, 'archive'), 'bad bytes')
    }
    if (directories.length < 3) throw new Error('verification failed')
    return 0
  }, message => warnings.push(message), async ms => { delays.push(ms) })
  assert.equal(result, 0)
  assert.equal(directories[0], undefined)
  assert.notEqual(directories[1], directories[2])
  for (const directory of directories.slice(1)) await assert.rejects(access(directory), {code: 'ENOENT'})
  assert.deepEqual(delays, [2000, 4000])
  assert.equal(warnings.length, 2)
})

test('propagates the final install failure at the configured limit', async () => {
  for (const attempts of [1, 2]) {
    let calls = 0
    const failure = new Error('checksum mismatch')
    await assert.rejects(runInstallationWithRetries(String(attempts), async () => {
      calls++
      throw failure
    }, () => {}, async () => {}), error => error === failure)
    assert.equal(calls, attempts)
  }
})

test('rejects invalid limits before installation', async () => {
  for (const input of ['0', '-1', '1.5', 'Infinity', 'NaN', 'invalid', '9007199254740992']) {
    await assert.rejects(runInstallationWithRetries(input, assert.fail, assert.fail), /positive integer/)
  }
})
