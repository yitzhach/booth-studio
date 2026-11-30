// The example booths in a real browser (DEMO_PHASE.md, task A7;
// src/examples.js): a first visit's welcome offers them, one tap opens a
// finished booth in the Artist workspace's guided steps with its pictures
// drawn on the page (no image files: every request under /assets is
// refused), Quick start offers all three, and one undo puts the booth that
// was there back. At a computer's width and at a phone's, with no sideways
// scroll and no page errors.
import { launchChromium } from './helpers/chromium.mjs';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url).pathname;
const server = await createServer({ root, server: { host: '127.0.0.1', port: 5265 } });
await server.listen();
const browser = await launchChromium();
const APP = 'http://127.0.0.1:5265';

const project = (page) => page.evaluate(() => {
  const p = window.__booth.project;
  return { name: p.name, works: p.art.filter((a) => (a.kind || 'art') === 'art').length, painted: Object.values(p.assets).filter((a) => a.role === 'artwork' && /^data:image\/jpeg;base64,/.test(a.data)).length, assets: Object.keys(p.assets).length };
});
const step = (page) => page.evaluate(() => document.querySelector('#inspector-content .guided')?.dataset.step || null);
const noSideways = (page, what) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth).then((d) => assert.ok(d <= 1, `${what}: ${d}px of sideways scroll`));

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

try {
  // One context for both widths: this sandbox's Chromium runs as one process,
  // and closing a context there closes the browser.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  // public/assets as if empty: everything must fall back to what is drawn in code.
  let refused = 0;
  await page.route('**/assets/**', (r) => (refused++, r.fulfill({ status: 404, body: '' })));
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const at = `${width}px`;
    await page.setViewportSize({ width, height });
    await forget(page);
    await page.goto(APP);
    await page.waitForFunction(() => !!window.__booth?.scene);

    // --- The welcome on a first visit offers the examples; one tap opens the painter's tent.
    await page.waitForSelector('#dialog[open] [data-action="example-painter"]');
    assert.equal(await page.locator('#dialog[open] [data-action^="example-"]').count(), 3, `${at}: three examples on the welcome`);
    await noSideways(page, `${at}, welcome`);
    await page.click('#dialog[open] [data-action="example-painter"]');
    await page.waitForSelector('#inspector-content .guided');
    assert.equal(await page.locator('#dialog[open]').count(), 0, `${at}: the welcome closes`);
    assert.equal(await page.evaluate(() => localStorage.getItem('booth.role')), 'artist', `${at}: an artist's first visit`);
    assert.equal(await step(page), 'booth', `${at}: the guided steps follow`);
    const painter = await project(page);
    assert.match(painter.name, /^Example/);
    assert.equal(painter.works, 9, `${at}: nine works hung`);
    assert.equal(painter.painted, 9, `${at}: each picture drawn on the page`);
    const ticked = await page.locator('.guided-steps li.done').count();
    assert.equal(ticked, 4, `${at}: every step but Share is already done`);
    await page.waitForTimeout(500);
    await noSideways(page, `${at}, painter`);

    // --- Quick start offers all three; the photographer's booth replaces the tent, and undo brings it back.
    await page.evaluate(() => document.querySelector('[data-action="guided-all"]').click());
    await page.click('[data-tab="layout"]');
    const qs = page.locator('#inspector-content [data-action="quick-start"]').first();
    await qs.scrollIntoViewIfNeeded();
    await qs.click();
    await page.waitForSelector('#dialog[open] #quick-start');
    assert.equal(await page.locator('#dialog[open] [data-action^="example-"]').count(), 3, `${at}: three examples in Quick start`);
    await page.uncheck('#qs-backup');
    await page.click('#dialog[open] [data-action="example-photographer"]');
    await page.waitForFunction(() => window.__booth.project.name.includes('photographer'));
    const photo = await project(page);
    assert.equal(photo.works, 10, `${at}: ten prints`);
    assert.equal(await page.evaluate(() => window.__booth.project.booth.venue), 'artshow');
    await page.click('[data-action="undo"]');
    await page.waitForFunction(() => window.__booth.project.name.includes('painter'));
    assert.equal((await project(page)).works, 9, `${at}: undo puts the tent back`);

    // --- The 10 × 20, and a reload keeps it: an example saves like any booth.
    await page.click('[data-tab="layout"]');
    await page.locator('#inspector-content [data-action="quick-start"]').first().click();
    await page.uncheck('#qs-backup');
    await page.click('#dialog[open] [data-action="example-pedestals"]');
    await page.waitForFunction(() => window.__booth.project.name.includes('10 × 20'));
    assert.equal((await project(page)).works, 12);
    await page.waitForFunction(() => document.querySelector('#save-status')?.textContent !== 'Saving…');
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForFunction(() => !!window.__booth?.scene);
    const back = await project(page);
    assert.match(back.name, /10 × 20/, `${at}: the example is there after a reload`);
    assert.equal(back.painted, 12, `${at}: with its pictures`);

    assert.deepEqual(errors, [], `${at}: no page errors`);
    console.log(`view-examples: ${at} ok (${refused} requests under /assets refused)`);
  }
  // --- On a phone that can share files, Save a picture shows the picture and
  // hands it to the share sheet on a tap of its own (src/actions/export.js).
  const phone = await context.newPage();
  phone.on('pageerror', (e) => errors.push(e.stack || e.message));
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
    window.__shared = [];
    navigator.canShare = (data) => !!data?.files?.length;
    navigator.share = async (data) => void window.__shared.push(...data.files.map((f) => `${f.name} ${f.type} ${f.size}`));
    localStorage.setItem('booth.guided', 'share');
  });
  await phone.goto(APP);
  await phone.waitForFunction(() => !!window.__booth?.scene);
  await phone.waitForSelector('#inspector-content .guided[data-step="share"]');
  let downloads = 0;
  phone.on('download', () => downloads++);
  await phone.locator('#inspector-content [data-action="save-picture"]').click();
  await phone.waitForSelector('#dialog[open] .picture-preview', { timeout: 90000 });
  assert.ok(await phone.evaluate(() => document.querySelector('.picture-preview').naturalWidth >= 2048), 'phone: the picture is shown');
  await phone.click('#picture-share');
  await phone.waitForFunction(() => window.__shared.length === 1);
  const shared = await phone.evaluate(() => window.__shared[0]);
  assert.match(shared, /-rendering\.png image\/png \d+/, `phone: the PNG goes to the share sheet (${shared})`);
  assert.equal(await phone.locator('#dialog[open]').count(), 0, 'phone: shared, the picture closes');
  assert.equal(downloads, 0, 'phone: nothing downloaded behind the share sheet');
  await phone.close();
  assert.deepEqual(errors, [], 'no page errors on the phone');
  console.log('view-examples: the example booths pass');
} finally {
  await browser.close();
  await server.close();
}
