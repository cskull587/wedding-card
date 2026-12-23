// Sews the artwork into card/art/*.webp.   node studio/build.mjs [piece ...]
// Needs puppeteer-core (npm i puppeteer-core) and Google Chrome.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.STUDIO_MODULES ? join(process.env.STUDIO_MODULES, 'x.js') : import.meta.url);
const puppeteer = (await import(pathToFileURL(require.resolve('puppeteer-core')).href)).default;
const out = join(here, '../card/art'); mkdirSync(out, { recursive: true });

const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
const open = async () => { const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.goto(pathToFileURL(join(here, 'art.html')).href); return p; };
const first = await open();
const all = await first.evaluate(() => Object.keys(ART).filter((k) => ART[k].draw));
const want = process.argv.slice(2).length ? process.argv.slice(2) : all;
const queue = want.slice(), pages = [first, await open(), await open()];
await Promise.all(pages.map(async (p) => {
  while (queue.length) {
    const n = queue.shift(), t = Date.now();
    try {
      const d = await p.evaluate((n) => sew(n, 0.82), n), buf = Buffer.from(d.split(',')[1], 'base64');
      writeFileSync(join(out, n + '.webp'), buf); console.log(n.padEnd(12), (buf.length / 1024 | 0) + ' KB', Date.now() - t + ' ms');
    } catch (e) { console.log('FAILED', n, e.message.split('\n')[0]); process.exitCode = 1; }
  }
}));
await b.close();
