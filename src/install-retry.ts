import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

export async function runInstallationWithRetries(
  input: string,
  install: (downloadDirectory?: string) => Promise<number>,
  warn: (message: string) => void,
  wait: (milliseconds: number) => Promise<void> = sleep
): Promise<number> {
  const attempts = Number(input || '3')
  if (
    !/^\d+$/.test(input || '3') ||
    !Number.isSafeInteger(attempts) ||
    attempts < 1
  ) {
    throw new Error('install_attempts must be a positive integer')
  }
  for (let attempt = 1; ; attempt++) {
    const directory =
      attempt === 1
        ? undefined
        : await mkdtemp(
            path.join(
              process.env.RUNNER_TEMP || os.tmpdir(),
              'mise-install-downloads-'
            )
          )
    try {
      return await install(directory)
    } catch (error) {
      if (attempt === attempts) throw error
      warn(
        `mise installation failed on attempt ${attempt} of ${attempts}. Retrying with a fresh downloads directory.`
      )
    } finally {
      if (directory) {
        await rm(directory, { recursive: true, force: true }).catch(() =>
          warn('Could not remove the temporary mise downloads directory.')
        )
      }
    }
    await wait(Math.min(attempt, 15) * 2000)
  }
}
