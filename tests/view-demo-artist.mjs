// The artist's demonstration (docs/DEMO.md → "An artist, five minutes";
// DEMO_PHASE.md task A8), walked click for click: from a first visit to a
// saved picture of the booth, in 25 clicks or fewer, signed out. At a
// phone's width and a computer's, each once with the network and once with
// it cut as soon as the page has loaded, as on a show floor. If a change
// breaks the demonstration, this is the suite that says so.
import { launchChromium } from './helpers/chromium.mjs';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url).pathname;
const server = await createServer({ root, server: { host: '127.0.0.1', port: 5266 } });
await server.listen();
const browser = await launchChromium();
const APP = 'http://127.0.0.1:5266';
const MAX_CLICKS = 25;
const WIDTHS = ['24', '30', '18', '36', '20'];

// A first visit again, from a plain page on the same origin (as view-guided does).
const forget = async (page) => {
  await page.goto(`${APP}/third-party-licenses.txt`);
  await page.evaluate(async () => {
    localStorage.clear();
    for (let i = 0; i < 20; i++) {
      await new Promise((done) => {
        const q = indexedDB.deleteDatabase('artist-os-booth-studio');
        q.onsuccess = q.onerror = () => done();
      });
      await new Promise((r) => setTimeout(r, 100));
      if (!(await indexedDB.databases()).some((d) => d.name === 'artist-os-booth-studio')) return;
    }
    throw new Error('the database would not go');
  });
};
const step = (page) => page.evaluate(() => document.querySelector('#inspector-content .guided')?.dataset.step || null);
const noSideways = (page, what) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth).then((d) => assert.ok(d <= 1, `${what}: ${d}px of sideways scroll`));

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  // Five pictures of the artist's own, of different shapes.
  const shot = async (w, h, color) => Buffer.from(await page.evaluate(([w, h, c]) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const x = cv.getContext('2d');
    x.fillStyle = c;
    x.fillRect(0, 0, w, h);
    return cv.toDataURL('image/png').split(',')[1];
  }, [w, h, color]), 'base64');

  const report = [];
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    for (const offline of [false, true]) {
      const at = `${width}px${offline ? ', offline' : ''}`;
      await context.setOffline(false);
      await page.setViewportSize({ width, height });
      await forget(page);
      await page.goto(APP);
      await page.waitForFunction(() => !!window.__booth?.scene);
      const pictures = [];
      for (const [i, [w, h, c]] of [[80, 60, '#a33'], [60, 80, '#3a3'], [64, 64, '#33a'], [90, 60, '#aa3'], [60, 75, '#3aa']].entries())
        pictures.push({ name: `work-${i + 1}.png`, mimeType: 'image/png', buffer: await shot(w, h, c) });
      if (offline) await context.setOffline(true);
      assert.equal(await page.evaluate(() => !!localStorage.getItem('booth.studio')), false, `${at}: signed out`);

      let clicks = 0;
      const tap = async (selector) => {
        const el = page.locator(selector).first();
        await el.scrollIntoViewIfNeeded();
        await el.click();
        clicks++;
      };

      // 1–2. Welcome → My booth; Quick start → Start this booth.
      await page.waitForSelector('#dialog[open] [data-action="role-artist"]');
      await tap('#dialog[open] [data-action="role-artist"]');
      await page.waitForSelector('#dialog[open] [data-action="qs-go"]');
      await tap('#dialog[open] [data-action="qs-go"]');
      await page.waitForSelector('#inspector-content .guided');
      assert.equal(await step(page), 'booth', `${at}: step 1`);
      // The "ready" notice shows now, for six seconds. On a phone it must not
      // sit on the step it is talking about: it goes over the booth instead.
      if (width <= 700) {
        const over = await page.evaluate(() => {
          const t = document.querySelector('#toast').getBoundingClientRect();
          const i = document.querySelector('#inspector-content').getBoundingClientRect();
          return { shown: document.querySelector('#toast').classList.contains('show'), clear: t.bottom <= i.top };
        });
        assert.ok(over.shown && over.clear, `${at}: the notice clears the step's controls`);
      }
      // 3. Next.
      await tap('#inspector-content [data-action="guided-next"]');
      assert.equal(await step(page), 'walls');
      // 4. White panels.
      await tap('#inspector-content .swatch-choice:has(input[value="#f4f3f0"])');
      assert.equal(await page.evaluate(() => window.__booth.project.booth.color), '#f4f3f0', `${at}: white panels`);
      // 5–6. Next; the Outdoor fair look.
      await tap('#inspector-content [data-action="guided-next"]');
      assert.equal(await step(page), 'light');
      await tap('#inspector-content [data-action="look-fair"]');
      assert.equal(await page.evaluate(() => window.__booth.project.booth.envPreset), 'artfair', `${at}: the fair look`);
      // 7–9. Next; Add my pictures, five of them, a width each, Hang them.
      await tap('#inspector-content [data-action="guided-next"]');
      assert.equal(await step(page), 'hang');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), tap('#inspector-content [data-action="guided-add-pictures"]')]);
      await chooser.setFiles(pictures);
      await page.waitForSelector('#dialog[open] #hang-form');
      for (const [i, w] of WIDTHS.entries()) await page.fill(`[data-hang="${i}"]`, w);
      await tap('#hang-go');
      await page.waitForFunction(() => window.__booth.project.art.filter((a) => (a.kind || 'art') === 'art').length >= 5);
      // 10. Space them evenly.
      await tap('#inspector-content [data-action="guided-space"]');
      const hung = await page.evaluate(() => window.__booth.project.art.filter((a) => (a.kind || 'art') === 'art').map((a) => a.w));
      assert.deepEqual([...hung].sort((a, b) => a - b), WIDTHS.map(Number).sort((a, b) => a - b), `${at}: five works at their widths`);
      // 11–12. Next; Save a picture.
      await tap('#inspector-content [data-action="guided-next"]');
      assert.equal(await step(page), 'share');
      const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), tap('#inspector-content [data-action="save-picture"]')]);
      assert.match(file.suggestedFilename(), /-rendering\.png$/, `${at}: a picture named as a rendering`);
      assert.ok(clicks <= MAX_CLICKS, `${at}: ${clicks} clicks, over ${MAX_CLICKS}`);
      await noSideways(page, at);
      report.push(`${at} ${clicks}`);
    }
  }
  await context.setOffline(false);
  // Between a phone and a laptop (a phone turned sideways, every iPad) the
  // inspector is a column at the right, and a notice centred on the window
  // sat across it: it goes over the booth's view instead, within it.
  for (const [width, height] of [[844, 390], [768, 1024], [1024, 768], [1180, 820]]) {
    await page.setViewportSize({ width, height });
    const fit = await page.evaluate(() => {
      const el = document.querySelector('#toast');
      el.textContent = 'Booth ready: a 10 × 10 fair tent. Every part of it can be changed in the steps.';
      el.classList.add('show');
      el.style.transition = 'none';
      const t = el.getBoundingClientRect();
      const i = document.querySelector('.inspector').getBoundingClientRect();
      el.classList.remove('show');
      el.style.transition = '';
      return { right: t.right, left: t.left, inspector: i.left };
    });
    assert.ok(fit.right <= fit.inspector && fit.left >= 0, `${width}×${height}: the notice (${Math.round(fit.left)}–${Math.round(fit.right)}) clears the inspector at ${Math.round(fit.inspector)}`);
  }
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`view-demo-artist: clicks from a first visit to a saved picture: ${report.join(' · ')}`);
  console.log('view-demo-artist: the artist demonstration passes');
} finally {
  await browser.close();
  await server.close();
}
