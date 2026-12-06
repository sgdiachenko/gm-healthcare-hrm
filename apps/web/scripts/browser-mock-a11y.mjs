// SPEC-02-AC-13, AC-32, AC-34 accessibility audit against the labelled MSW mock (evidence mode: browser-mock).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const base = process.env.HRM_MOCK_URL ?? 'http://127.0.0.1:4200/';
const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {};
const report = [];

// Contrast helpers for non-text indicators (WCAG 1.4.11), which axe-core does not evaluate.
const contrastProbe = () => {
  const parse = (value) => {
    const match = value.match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const luminance = ({ r, g, b }) => {
    const channel = (value) => { const s = value / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const backdrop = (element) => {
    for (let node = element; node; node = node.parentElement) {
      const color = parse(getComputedStyle(node).backgroundColor);
      if (color && color.a === 1) return color;
      if (color && color.a > 0) return null; // translucent layer: needs manual inspection
      if (getComputedStyle(node).backgroundImage !== 'none') return null;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  return { parse, ratio, backdrop };
};

async function axeContrast(page, label) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const incomplete = result.incomplete.filter((rule) => rule.id === 'color-contrast').flatMap((rule) => rule.nodes.map((node) => node.target.join(' ')));
  report.push({ state: label, violations: result.violations.map((rule) => `${rule.id}: ${rule.nodes.map((node) => node.target.join(' ')).join(', ')}`), contrastNeedsReview: incomplete });
  assert.deepEqual(result.violations.map((rule) => rule.id), [], `${label}: axe WCAG A/AA violations ${JSON.stringify(result.violations.map((rule) => [rule.id, rule.nodes.map((node) => node.target)]))}`);
  return incomplete;
}

// Walk Tab forward and back through the page; check each stop has a name and a visible 3:1 focus indicator.
async function focusAudit(page, label) {
  // Restart sequential navigation at the document start: after a route change focus sits on the page heading and Chromium keeps it as the starting point.
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.body.setAttribute('tabindex', '-1');
    document.body.focus();
    document.body.removeAttribute('tabindex');
  });
  const describe = () => page.evaluate((probeSource) => {
    const probe = new Function(`return (${probeSource})()`)();
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    const name = element.getAttribute('aria-label') || [...(element.labels ?? [])].map((item) => item.textContent.trim()).join(' ') || element.textContent.trim();
    const style = getComputedStyle(element);
    const outline = probe.parse(style.outlineColor);
    const behind = probe.backdrop(element.parentElement ?? element);
    return {
      key: element.id || element.getAttribute('aria-label') || `${element.tagName.toLowerCase()}:${element.textContent.trim()}`,
      name,
      focusVisible: element.matches(':focus-visible'),
      outline: `${style.outlineStyle} ${style.outlineWidth}`,
      outlineVisible: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      outlineContrast: outline && behind ? Number(probe.ratio(outline, behind).toFixed(2)) : null,
    };
  }, contrastProbe.toString());
  const forward = [];
  for (let step = 0; step < 20; step += 1) {
    await page.keyboard.press('Tab');
    const stop = await describe();
    if (!stop || forward.some((item) => item.key === stop.key)) break;
    forward.push(stop);
  }
  const expected = await page.evaluate(() => [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')]
    .filter((element) => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
    .map((element) => element.id || element.getAttribute('aria-label') || `${element.tagName.toLowerCase()}:${element.textContent.trim()}`));
  assert.deepEqual(forward.map((item) => item.key), expected, `${label}: Tab order must follow the visual DOM order of every control`);
  // The forward walk ended past the last control (browser chrome) or wrapped to the first; step back to the last.
  if ((await describe())?.key !== forward.at(-1).key) await page.keyboard.press('Shift+Tab');
  assert.equal((await describe())?.key, forward.at(-1).key, `${label}: Shift+Tab past the end must return to the last control`);
  const backward = [];
  for (let step = 1; step < forward.length; step += 1) {
    await page.keyboard.press('Shift+Tab');
    backward.push((await describe())?.key);
  }
  assert.deepEqual(backward, forward.slice(0, -1).map((item) => item.key).reverse(), `${label}: Shift+Tab must reverse the Tab order`);
  for (const stop of forward) {
    assert.ok(stop.name, `${label}: ${stop.key} needs a programmatic name`);
    assert.ok(stop.focusVisible && stop.outlineVisible, `${label}: ${stop.key} needs a visible keyboard focus indicator (${stop.outline})`);
    assert.ok(stop.outlineContrast !== null && stop.outlineContrast >= 3, `${label}: ${stop.key} focus indicator contrast ${stop.outlineContrast}:1 is below 3:1`);
  }
  report.push({ state: `${label} focus`, order: forward.map(({ key, name, outline, outlineContrast }) => ({ key, name, outline, outlineContrast })) });
}

// Input borders and the reveal icon are essential non-text indicators (WCAG 1.4.11).
async function indicatorContrast(page, label) {
  const values = await page.evaluate((probeSource) => {
    const probe = new Function(`return (${probeSource})()`)();
    const check = (selector, property) => {
      const element = document.querySelector(selector);
      // A disabled control is exempt from the non-text contrast requirement (WCAG 1.4.11).
      if (!element || !element.getClientRects().length || element.disabled) return null;
      const color = probe.parse(getComputedStyle(element)[property]);
      const behind = probe.backdrop(element.parentElement);
      return { selector, property, ratio: color && behind ? Number(probe.ratio(color, behind).toFixed(2)) : null };
    };
    return [check('#username', 'borderTopColor'), check('#password', 'borderTopColor'), check('.reveal', 'color'), check('.primary-button', 'backgroundColor')].filter(Boolean);
  }, contrastProbe.toString());
  for (const value of values) assert.ok(value.ratio !== null && value.ratio >= 3, `${label}: ${value.selector} ${value.property} contrast ${value.ratio}:1 is below 3:1`);
  report.push({ state: `${label} non-text`, indicators: values });
}

// axe cannot compute contrast for text over the brand gradient/artwork. Hide the text, capture its content box
// and take the worst ratio between the text colour and every background pixel behind it.
async function imageBackdropContrast(page, label, selectors) {
  const results = [];
  for (const selector of selectors) {
    const target = page.locator(selector).first();
    if (!(await target.count()) || !(await target.isVisible())) continue;
    // Short viewports put some brand text below the fold; a clip must lie inside the viewport.
    await target.scrollIntoViewIfNeeded();
    const info = await target.evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const inset = (side) => parseFloat(style[`border${side}Width`]) + parseFloat(style[`padding${side}`]);
      element.setAttribute('data-a11y-probe', '');
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      return {
        color: style.color,
        large: size >= 24 || (bold && size >= 18.66),
        clip: { x: rect.left + inset('Left'), y: rect.top + inset('Top'), width: rect.width - inset('Left') - inset('Right'), height: rect.height - inset('Top') - inset('Bottom') },
      };
    });
    const hide = await page.addStyleTag({ content: '[data-a11y-probe],[data-a11y-probe] *{color:transparent!important;text-shadow:none!important;caret-color:transparent!important}[data-a11y-probe]::before,[data-a11y-probe]::after{visibility:hidden!important}' });
    const png = await page.screenshot({ clip: info.clip, scale: 'css', animations: 'disabled' });
    await hide.evaluate((element) => element.remove());
    await target.evaluate((element) => element.removeAttribute('data-a11y-probe'));
    const ratio = await page.evaluate(async ({ data, color, probeSource }) => {
      const probe = new Function(`return (${probeSource})()`)();
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const text = probe.parse(color);
      let worst = Infinity;
      for (let index = 0; index < pixels.length; index += 4) {
        worst = Math.min(worst, probe.ratio(text, { r: pixels[index], g: pixels[index + 1], b: pixels[index + 2] }));
      }
      return Number(worst.toFixed(2));
    }, { data: png.toString('base64'), color: info.color, probeSource: contrastProbe.toString() });
    const required = info.large ? 3 : 4.5;
    results.push({ selector, ratio, required });
    assert.ok(ratio >= required, `${label}: ${selector} worst-case contrast ${ratio}:1 over its image backdrop is below ${required}:1`);
  }
  report.push({ state: `${label} image backdrop`, text: results });
  return results.length;
}

const brandText = ['.brand-top .brand-lockup strong', '.brand-top .brand-lockup small', '.brand-tag', '.brand-copy h2', '.brand-copy > p:not(.portrait-copy):not(.mobile-copy)', '.brand-copy .portrait-copy', '.brand-copy .mobile-copy', '.brand-foot', '.portrait-foot', '.portrait-header .brand-lockup strong', '.portrait-header .brand-lockup small'];

const signInReady = async (page) => {
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await page.locator('app-mock-pill .pill').first().waitFor({ state: 'attached' });
};

const browser = await chromium.launch({ headless: true, ...executable });
try {
  // AC-32 and AC-34 across the layouts the sign-in screen ships.
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }, { width: 1023, height: 768 }, { width: 890, height: 626 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 599, height: 500 }, { width: 600, height: 500 }, { width: 1023, height: 1366 }, { width: 1024, height: 1366 }, { width: 1280, height: 699 }, { width: 1280, height: 700 }]) {
    const label = `${viewport.width}x${viewport.height}`;
    const page = await (await browser.newContext({ viewport })).newPage();
    await page.goto(base);
    await signInReady(page);
    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      controls: [...document.querySelectorAll('input,button')].filter((element) => element.getClientRects().length)
        .filter((element) => element.getBoundingClientRect().right > document.documentElement.clientWidth).map((element) => element.id || element.getAttribute('aria-label') || element.textContent.trim()),
    }));
    assert.ok(overflow.document <= 0 && overflow.controls.length === 0, `${label}: horizontal overflow ${JSON.stringify(overflow)}`);
    await axeContrast(page, `${label} sign-in`);
    await indicatorContrast(page, `${label} sign-in`);
    assert.ok(await imageBackdropContrast(page, `${label} sign-in`, brandText) > 0, `${label}: brand text must be measured`);
    await focusAudit(page, `${label} sign-in`);
    await page.getByRole('button', { name: 'Show password' }).click();
    await axeContrast(page, `${label} password revealed`);
    await page.getByLabel('Username').fill('mara');
    await page.getByLabel('Password', { exact: true }).fill('');
    assert.equal(await page.getByRole('button', { name: 'Sign in', exact: true }).isDisabled(), true, `${label}: the incomplete form disables the button`);
    await axeContrast(page, `${label} disabled submit`);
    await indicatorContrast(page, `${label} disabled submit`);
    await page.getByLabel('Username').fill('mara');
    await page.getByLabel('Password', { exact: true }).fill('demo-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.locator('header h1', { hasText: 'Shift coverage' }).waitFor();
    await axeContrast(page, `${label} shift coverage`);
    await page.close();
  }

  // AC-13: Chromium with device scale factor 2 and a 640x400 DIP window (1280x800 device px) gives the same CSS viewport
  // and devicePixelRatio as 200% page zoom. Headless Playwright cannot press the browser-UI zoom shortcut.
  const zoomBrowser = await chromium.launch({ headless: true, args: ['--force-device-scale-factor=2', '--window-size=640,400'], ...executable });
  try {
    const zoomContext = await zoomBrowser.newContext({ viewport: null });
    const page = await zoomContext.newPage();
    await page.goto(base);
    await signInReady(page);
    const metrics = await page.evaluate(() => ({ innerWidth, devicePixelRatio, outerWidth }));
    assert.equal(metrics.devicePixelRatio, 2, 'zoom emulation must double the device pixel ratio');
    assert.ok(metrics.innerWidth <= 660, `zoomed CSS viewport should be about 640 px, got ${metrics.innerWidth}`);
    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      controls: [...document.querySelectorAll('input,button')].filter((element) => element.getClientRects().length).map((element) => [element.id || element.getAttribute('aria-label') || element.textContent.trim(), Math.round(element.getBoundingClientRect().right - document.documentElement.clientWidth)]),
    }));
    assert.ok(overflow.document <= 0, `200% zoom must not scroll horizontally (overflow ${overflow.document}px)`);
    for (const [control, past] of overflow.controls) assert.ok(past <= 0, `200% zoom: ${control} overflows by ${past}px`);
    await axeContrast(page, '200% zoom sign-in');
    await focusAudit(page, '200% zoom sign-in');
    await page.getByLabel('Username').fill('mara');
    await page.getByLabel('Password', { exact: true }).fill('demo-password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await page.waitForFunction(() => document.querySelector('#password')?.type === 'text');
    await page.getByLabel('Password', { exact: true }).press('Enter');
    await page.locator('header h1', { hasText: 'Shift coverage' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '200% zoom shift coverage must not scroll horizontally');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await signInReady(page);
    report.push({ state: '200% zoom', metrics, overflow });
  } finally {
    await zoomBrowser.close();
  }

  if (process.env.HRM_A11Y_REPORT) console.log(JSON.stringify(report, null, 2));
  const review = [...new Set(report.flatMap((entry) => entry.contrastNeedsReview ?? []))];
  const measured = report.flatMap((entry) => entry.text ?? []);
  console.log(`Browser mock accessibility passed: ${report.filter((entry) => entry.violations).length} axe WCAG 2.2 A/AA scans with zero violations; ${measured.length} brand-text pixel contrast checks (min ${Math.min(...measured.map((item) => item.ratio))}:1); Tab/Shift+Tab order, names and visible focus on every control; non-text indicators >= 3:1; 200% zoom without horizontal scroll.`);
  if (review.length) console.log(`axe marked these for review; covered by the pixel check above: ${review.join('; ')}`);
} finally {
  await browser.close();
}
