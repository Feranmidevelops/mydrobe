import { execFileSync } from 'node:child_process'
import { expect, test as base } from '@playwright/test'
import { DRESSED_BEFORE_KEY } from '../../src/features/outfits/starter-look.ts'

/** Console noise that isn't the app's fault. Only add to this with a reason. */
const IGNORED = [/GL Driver Message/, /GPU stall due to ReadPixels/]

/** A healthy WebKit closes in well under a second. */
const WEBKIT_CLOSE_MS = 20_000

/**
 * Ends the WebKit this worker started, with every process it started in turn.
 * Playwright's WebKit build for Windows runs as Playwright.exe, a child of the
 * worker, with its web, GPU and network processes as its own children.
 */
function endWebKit() {
  try {
    const ids = execFileSync(
      'powershell',
      ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${process.pid} AND Name='Playwright.exe'").ProcessId`],
      { encoding: 'utf8' },
    )
    for (const id of ids.split(/\s+/).filter(Boolean)) execFileSync('taskkill', ['/PID', id, '/T', '/F'], { stdio: 'ignore' })
  } catch {
    // Already gone.
  }
}

/**
 * Playwright's test, plus a guard that fails any test whose page throws or logs
 * an error. Tests that provoke errors on purpose opt out with `allowPageErrors`,
 * or list the expected messages in `ignoredConsole`.
 */
export const test = base.extend<
  { allowPageErrors: boolean; ignoredConsole: RegExp[]; pageErrors: string[]; returningVisitor: boolean; visitorHistory: void },
  { closeFrozenWebKit: void }
>({
  allowPageErrors: [false, { option: true }],
  ignoredConsole: [[], { option: true }],
  /*
   * A first-time visitor finds the mannequin in a starter look. Tests start as
   * someone who has dressed it before, so it opens bare and each test chooses
   * what goes on; first-visit.spec.ts turns this off.
   */
  returningVisitor: [true, { option: true }],
  visitorHistory: [
    async ({ context, returningVisitor }, use) => {
      if (returningVisitor) {
        await context.addInitScript((key) => {
          try {
            if (localStorage.getItem(key) === null) localStorage.setItem(key, '1')
          } catch {
            // No storage at all: then nobody is ever a returning visitor.
          }
        }, DRESSED_BEFORE_KEY)
      }
      await use()
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page, allowPageErrors, ignoredConsole }, use) => {
      const errors: string[] = []
      const ignored = [...IGNORED, ...ignoredConsole]
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
      page.on('console', (message) => {
        if (message.type() === 'error' && !ignored.some((pattern) => pattern.test(message.text()))) {
          errors.push(`console: ${message.text()}`)
        }
      })
      await use(errors)
      if (!allowPageErrors) expect(errors, 'the page logged errors').toEqual([])
    },
    { auto: true },
  ],
  /*
   * Playwright's WebKit build for Windows now and then freezes a page so hard
   * that closing the browser never finishes. The worker then sits for five
   * minutes before Playwright kills it and fails the run, even when every test
   * passed. So when a worker is done, its WebKit gets a while to close, and is
   * then ended.
   */
  closeFrozenWebKit: [
    async ({ browser, browserName }, use) => {
      await use()
      if (browserName !== 'webkit' || process.platform !== 'win32') return
      let timer: ReturnType<typeof setTimeout> | undefined
      const closed = await Promise.race([
        browser.close().then(
          () => true,
          () => true,
        ),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), WEBKIT_CLOSE_MS)
        }),
      ])
      clearTimeout(timer)
      if (!closed) endWebKit()
    },
    { scope: 'worker', auto: true },
  ],
})

export { expect }
