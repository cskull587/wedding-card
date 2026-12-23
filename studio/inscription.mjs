// Hindi needs proper letter shaping, which Chrome does and Pillow may not.
// Draws a line of text as a white-on-black mask for door.py to carve.
//   node studio/inscription.mjs <font.ttf> <out.png> <width> <height> <size> "text"
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(process.env.STUDIO_MODULES ? join(process.env.STUDIO_MODULES, 'x.js') : import.meta.url);
const puppeteer = (await import(pathToFileURL(require.resolve('puppeteer-core')).href)).default;
const [, , font, out, w, h, size, text] = process.argv;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/ttf;base64,${readFileSync(font).toString('base64')})}body{margin:0;background:#000;color:#fff;height:100vh;display:grid;place-items:center;font:${size}px F;white-space:nowrap}</style><div></div>`);
await p.$eval('div', (d, t) => { d.textContent = t; }, text);
await p.evaluate(() => document.fonts.load('80px F', 'श्री').then(() => document.fonts.ready));
await p.screenshot({ path: out }); await b.close();
