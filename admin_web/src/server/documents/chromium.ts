/**
 * Server-side PDF rendering with headless Chromium (puppeteer-core). The printable HTML is
 * self-contained (Noto fonts inlined), so Hindi renders exactly as in the editor. Import through
 * render-pdf.ts in app code (server-only); this file has no Next.js imports so it can be tested.
 */

import { existsSync } from 'node:fs';
import { ApiError } from '../http/errors.ts';

const CANDIDATES = [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/google/chrome/chrome',
  '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

/** CHROMIUM_PATH / PUPPETEER_EXECUTABLE_PATH, else the first usual install location that exists. */
export function findChromium(env: Record<string, string | undefined> = process.env, exists: (p: string) => boolean = existsSync): string | null {
  for (const key of ['CHROMIUM_PATH', 'PUPPETEER_EXECUTABLE_PATH']) {
    const p = env[key]?.trim();
    if (p && exists(p)) return p;
  }
  return CANDIDATES.find((p) => exists(p)) ?? null;
}

export const CHROMIUM_MISSING_MESSAGE =
  'PDF rendering is not available on this server: Chromium was not found. Install Chromium (or Google Chrome) and set CHROMIUM_PATH.';

/** Renders A4 PDF bytes from self-contained printable HTML. */
export async function renderPdf(html: string, opts: { timeoutMs?: number } = {}): Promise<Buffer> {
  const executablePath = findChromium();
  if (!executablePath) throw new ApiError(503, 'SERVICE_UNAVAILABLE', CHROMIUM_MISSING_MESSAGE);
  const timeout = opts.timeoutMs ?? 45_000;
  const { default: puppeteer } = await import('puppeteer-core');
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
      timeout,
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(timeout);
    await page.setContent(html, { waitUntil: 'load', timeout });
    await page.waitForNetworkIdle({ idleTime: 250, timeout }).catch(() => undefined);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    return Buffer.from(pdf);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', `Could not render the PDF: ${err instanceof Error ? err.message : 'Chromium failed.'}`);
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
