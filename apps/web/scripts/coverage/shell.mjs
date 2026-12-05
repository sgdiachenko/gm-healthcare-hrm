// Shell and sign-in browser criteria of SPEC-02 R2 and SPEC-03 R2 (evidence mode: browser-mock, intercepted, on the
// live build). The Mock pill rows are in mock.mjs.
import assert from 'node:assert/strict';
import { check, launch, loaded, open, report } from './support.mjs';

const base = process.env.HRM_LIVE_URL ?? 'http://127.0.0.1:4201/';
const browser = await launch();
const LONG = 'Maximiliane Hohenzollern-Sigmaringen';
const PAIRS = ['12/16', '14/20', '16/24', '20/28'];

async function scene(options, body) {
  const session = await open(browser, base, { target: {}, ...options });
  try { await loaded(session.page); await body(session.page, session); } finally { await session.close(); }
}
async function signIn(size, body) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: size });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.route('**/api/v1/**', (route) => (route.request().url().endsWith('/csrf') ? route.fulfill({ status: 204 }) : route.fulfill({ status: 401, json: { code: 'AUTHENTICATION_REQUIRED' } })));
  try { await page.goto(base); await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor(); await page.evaluate(() => document.fonts.ready); await body(page); } finally { await context.close(); }
}
const style = (locator, ...names) => locator.evaluate((node, keys) => keys.map((key) => getComputedStyle(node)[key]), names);
/** Size/line-height pairs of every element with visible own text under `root`. */
const typePairs = (page, root, exempt) => page.evaluate(([selector, skip]) => [...document.querySelectorAll(`${selector} *`)]
  .filter((node) => node.getClientRects().length && !node.closest(skip) && [...node.childNodes].some((child) => child.nodeType === 3 && child.nodeValue.trim()))
  .map((node) => { const s = getComputedStyle(node); return [`${parseFloat(s.fontSize)}/${parseFloat(s.lineHeight)}`, `${node.tagName.toLowerCase()}.${node.className}`]; }), [root, exempt]);

await check(['SPEC-02-AC-39', 'SPEC-03-AC-51'], 'no viewport guidance on sign-in or on authenticated routes at any width', async () => {
  for (const width of [390, 800, 1024, 1920]) {
    await signIn({ width, height: 800 }, async (page) => assert.doesNotMatch(await page.locator('body').innerText(), /1024 px|wider screen|larger screen|screen size/i));
    await scene({ width, height: 800 }, async (page) => assert.doesNotMatch(await page.locator('body').innerText(), /1024 px|wider screen|larger screen/i));
  }
});
await check(['SPEC-02-AC-48', 'SPEC-02-AC-49', 'SPEC-02-AC-50', 'SPEC-02-AC-53', 'SPEC-02-AC-54'], 'stacked, two-column and short arrangements with unchanged control and lockup sizes', async () => {
  for (const [width, height, stacked] of [[390, 844, true], [599, 500, true], [768, 1024, true], [1023, 1200, true], [768, 600, false], [1024, 1366, false], [1280, 800, false], [1280, 600, false]]) await signIn({ width, height }, async (page) => {
    assert.equal(await page.locator('.portrait-header').isVisible(), stacked, `${width}x${height} stacked`);
    const heights = await page.evaluate(() => { const h = (s) => { return Math.round(document.querySelector(s).getBoundingClientRect().height); }; const reveal = document.querySelector('.reveal').getBoundingClientRect(); return { input: h('#username'), submit: h('.primary-button'), reveal: [Math.round(reveal.width), Math.round(reveal.height)] }; });
    assert.deepEqual(heights, { input: 54, submit: 50, reveal: [38, 38] }, `${width}x${height}`);
    const lockup = await page.evaluate(() => [...document.querySelectorAll('.brand-lockup strong, .brand-lockup small')].filter((node) => node.getClientRects().length).map((node) => `${node.className}:${parseFloat(getComputedStyle(node).fontSize)}`));
    const sizes = lockup.map((entry) => Number(entry.split(':')[1]));
    const expected = width < 600 ? [16] : stacked ? [19, 12] : [19, 11];
    assert.deepEqual([...new Set(sizes)].sort((a, b) => b - a), expected, `${width}x${height} lockup ${lockup}`);
    if (!stacked && height < 700) assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'short arrangement fits');
  });
});
await check(['SPEC-02-AC-52'], 'sign-in text other than headings and lockup uses the four pairs', async () => {
  for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]]) await signIn({ width, height }, async (page) => {
    const bad = (await typePairs(page, 'app-root', 'h1, h2, .brand-lockup, .brand-tag, .sr-only, .skip, app-mock-pill')).filter(([pair]) => !PAIRS.includes(pair));
    assert.deepEqual(bad, [], `${width}x${height}`);
  });
});
await check(['SPEC-03-AC-52'], 'sign-in renders without clipped content at the listed sizes', async () => {
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [890, 626], [768, 1024], [390, 844]]) await signIn({ width, height }, async (page) => {
    const bad = await page.evaluate(() => [...document.querySelectorAll('h1, h2, p, label, button, input, a')].filter((node) => node.getClientRects().length && !node.closest('.sr-only')).filter((node) => { const r = node.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || node.tagName !== 'INPUT' && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX === 'hidden'; }).map((node) => node.textContent.trim().slice(0, 30)));
    assert.deepEqual(bad, [], `${width}x${height}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  });
});
await check(['SPEC-03-AC-54', 'SPEC-03-AC-55', 'SPEC-03-AC-56', 'SPEC-03-AC-57', 'SPEC-03-AC-58', 'SPEC-03-AC-61', 'SPEC-03-AC-62', 'SPEC-03-AC-64', 'SPEC-03-AC-68', 'SPEC-03-AC-75', 'SPEC-03-AC-71'], 'sticky header by width: height, scroll padding, brand, identity, type and control heights', async () => {
  for (const width of [390, 599, 600, 1023, 1024, 1920]) await scene({ width, height: 800 }, async (page) => {
    const narrow = width < 600, height = narrow ? 56 : 48;
    const header = page.locator('header.hdr');
    const frame = await header.boundingBox();
    assert.deepEqual([Math.round(frame.height), Math.round(frame.width), Math.round(frame.y)], [height, width, 0]);
    assert.deepEqual(await style(header, 'position'), ['sticky']);
    assert.deepEqual(await style(page.locator('html'), 'scrollPaddingTop'), [`${height}px`]);
    assert.equal(await page.locator('.brand .word').isVisible(), !narrow);
    assert.equal(await page.locator('.brand').getAttribute('aria-label'), 'GM HWM, home');
    assert.equal(await page.locator('header .name').isVisible(), !narrow);
    assert.equal(await page.locator('header .role').isVisible(), width >= 1024);
    assert.deepEqual(await style(page.locator('header h1'), 'fontSize', 'lineHeight', 'fontWeight'), ['16px', '24px', '600']);
    if (!narrow) assert.deepEqual(await style(page.locator('header .name'), 'fontSize', 'lineHeight', 'fontWeight'), ['12px', '16px', '600']);
    if (width >= 1024) assert.deepEqual(await style(page.locator('header .role'), 'fontSize', 'lineHeight', 'fontWeight'), ['12px', '16px', '400']);
    for (const control of ['.signout', '.cv-dept mat-select', '.cv-week button >> nth=0']) assert.equal(Math.round((await page.locator(control).boundingBox()).height), narrow ? 40 : 32, `${width} ${control}`);
    if (width < 1024) {
      assert.equal(await page.getByRole('button', { name: 'Sign out' }).count(), 1);
      assert.ok((await page.locator('.signout .label').boundingBox()).width <= 1, `${width}: no visible text`);
    } else assert.ok((await page.locator('.signout .label').boundingBox()).width > 20, `${width}: visible text`);
    if (narrow) {
      const boxes = [];
      for (const selector of ['.brand', 'header h1', 'header .avatar', '.signout']) boxes.push(await page.locator(selector).boundingBox());
      assert.ok(boxes.every((b, i) => i === 0 || b.x >= boxes[i - 1].x + boxes[i - 1].width - 0.5), 'logo, title, avatar, sign out');
      assert.deepEqual(await style(page.locator('header h1'), 'borderLeftWidth'), ['0px']);
    }
  });
});
await check(['SPEC-03-AC-65'], 'header and coverage text uses only the four pairs', async () => {
  for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]]) await scene({ width, height }, async (page) => {
    const bad = (await typePairs(page, 'app-root', '.sr, .skip, .cdk-visually-hidden, svg, option, select')).filter(([pair]) => !PAIRS.includes(pair));
    assert.deepEqual(bad, [], `${width}x${height}`);
  });
});
await check(['SPEC-03-AC-72', 'SPEC-03-AC-73', 'SPEC-03-AC-74'], 'a title that does not fit is one truncated line with its full name, and returns when it fits', () => scene({ width: 360, height: 800, displayName: LONG }, async (page) => {
  const title = page.locator('header h1');
  const full = 'Shift coverage and weekly staffing plan';
  await title.evaluate((node, value) => { node.textContent = value; }, full);
  assert.deepEqual(await style(title, 'textOverflow', 'whiteSpace', 'overflowX'), ['ellipsis', 'nowrap', 'hidden']);
  assert.ok(await title.evaluate((node) => node.scrollWidth > node.clientWidth && node.getBoundingClientRect().height <= 24));
  assert.equal(await page.getByRole('heading', { level: 1, name: full }).count(), 1);
  await page.setViewportSize({ width: 1000, height: 360 });
  assert.ok(await title.evaluate((node) => node.scrollWidth <= node.clientWidth), 'full title after rotation');
}));

await browser.close();
report(['SPEC-02-AC-39', 'SPEC-02-AC-48', 'SPEC-02-AC-49', 'SPEC-02-AC-50', 'SPEC-02-AC-52', 'SPEC-02-AC-53', 'SPEC-02-AC-54', ...['50', '51', '52', '54', '55', '56', '57', '58', '61', '62', '64', '65', '68', '71', '75', '72', '73', '74'].map((n) => `SPEC-03-AC-${n}`)].filter((id) => id !== 'SPEC-03-AC-50'));
