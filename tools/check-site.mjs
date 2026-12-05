// Regression checks to run after a change, across every theme a visitor can
// pick in the palette switcher. Exits non-zero if anything fails.
//
//   npm run build && npm run preview     # in another terminal
//   npm run check
//
// Checks:
//   page      no console errors, no horizontal scroll (each theme × width)
//   seam      hero photo fades into the next section with no visible line
//   player    the video overlay's / code dialog's ✕ is on top (not under the
//             header) and closes it; ACCESS_CODE=<code> also tries the code
//   routes    /reconstructions renders; header nav leads back to home sections
//   icons     tab icon, home-screen icon, manifest and theme-color swap per
//             theme × language, and every referenced file loads
import { LANGS, launch, openSite, visibleThemes } from './lib/browser.mjs';

const WIDTHS = [390, 768, 1280, 1920];
const themes = visibleThemes();
const failures = [];
const fail = (check, msg) => {
  failures.push(`${check}: ${msg}`);
  console.log(`  ✗ ${check}: ${msg}`);
};

const browser = await launch();

// Decode a PNG screenshot into RGBA bytes inside Chromium (no image deps).
async function rgba(buffer) {
  const p = await browser.newPage();
  const data = await p.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, px: Array.from(ctx.getImageData(0, 0, img.width, img.height).data) };
  }, buffer.toString('base64'));
  await p.close();
  return data;
}

console.log(`Themes: ${themes.join(', ')}\n`);

console.log('page + seam');
for (const theme of themes) {
  for (const width of WIDTHS) {
    const tag = `${theme} @${width}`;
    const page = await openSite(browser, { width, height: 900, theme });
    if (page.errors.length) fail('page', `${tag} console errors: ${page.errors.join(' | ')}`);
    if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) fail('page', `${tag} horizontal scroll`);

    // Seam: the hero photo reaches past the hero's bottom edge, under the
    // start of the episodes, and fades out there. Checked in two 12px strips
    // at the screen edges (left under the text scrim, right under the photo,
    // clear of the content column), averaged across the strip so the photo's
    // own texture (waterline, glints) doesn't count:
    // - no step in color at the hero's bottom edge (where a section would
    //   end in a line): the change across the edge may not stand out from
    //   the changes just above and below it — the photo's own texture
    //   (glints, the wake) changes gradually everywhere, a cut-off doesn't;
    // - the photo has fully faded before its own bottom edge, so that edge
    //   can't show;
    // - 220px below the hero there's only the flat page background.
    await page.evaluate(() => {
      const r = document.getElementById('top').getBoundingClientRect();
      window.scrollTo({ top: r.bottom + scrollY - 400, behavior: 'instant' }); // page has smooth scrolling
    });
    await page.waitForTimeout(300);
    const { bottom, photoBottom } = await page.evaluate(() => ({
      bottom: document.getElementById('top').getBoundingClientRect().bottom,
      photoBottom: document.querySelector('#top img').getBoundingClientRect().bottom,
    }));
    const top = Math.floor(bottom) - 16; // 16 rows above the edge for comparison
    for (const x of [2, width - 14]) {
      const { w, h, px } = await rgba(await page.screenshot({ clip: { x, y: top, width: 12, height: 240 } }));
      const row = (y) => [0, 1, 2].map((ch) => {
        let sum = 0;
        for (let i = 0; i < w; i++) sum += px[(y * w + i) * 4 + ch];
        return Math.round(sum / w);
      });
      const differs = (a, b, tol) => a.some((v, i) => Math.abs(v - b[i]) > tol);
      const bg = row(h - 1);
      const band = (from, to) => {
        const rs = Array.from({ length: to - from }, (_, i) => row(from + i));
        return [0, 1, 2].map((ch) => Math.round(rs.reduce((sum, r) => sum + r[ch], 0) / rs.length));
      };
      const gap = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      const step = (k) => gap(band(k - 4, k), band(k, k + 4)); // change across row k, 4-row bands
      const atEdge = step(16);
      const around = Math.max(step(8), step(12), step(20), step(24));
      // ≥12: a glint ending right at the edge can stand out locally by ~10;
      // a cut-off photo (episodes made opaque) jumps by 17–21 at 768–1920.
      if (atEdge > around * 2 + 4 && atEdge >= 12) fail('seam', `${tag} x=${x}: line at the hero's bottom edge, color jumps by ${atEdge} there vs ≤${around} just around it`);
      const edge = Math.round(photoBottom) - 2 - top;
      if (edge > 0 && edge < h && differs(row(edge), bg, 2)) fail('seam', `${tag} x=${x}: photo not faded out at its bottom edge, rgb(${row(edge)}) vs rgb(${bg})`);
      for (let y = h - 40; y < h; y++) {
        if (differs(row(y), bg, 2)) {
          fail('seam', `${tag} x=${x}: photo still visible ${y - 16}px below the hero, rgb(${row(y)}) vs rgb(${bg})`);
          break;
        }
      }
    }
    await page.close();
  }
}

// A visitor who picked another palette back when the picker existed still
// gets the site's theme, and there's no picker button.
{
  const page = await openSite(browser, { width: 390, theme: 'blue' });
  const r = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    picker: !!document.querySelector('[aria-label="Переключить тестовую палитру"]'),
  }));
  if (themes.length === 1 && r.theme !== themes[0]) fail('page', `saved theme 'blue' overrides the site theme: data-theme=${r.theme}`);
  if (themes.length === 1 && r.picker) fail('page', 'theme picker button is shown');
  await page.close();
}

console.log('player');
// The video overlay (and the access-code dialog) must sit above everything —
// the fixed header included — so its ✕ can be tapped, whether opened from an
// episode card (inside a section with its own stacking context) or from the
// hero's trailer button. Episodes behind an access code open the code dialog
// first; with ACCESS_CODE=<code> in the environment the check also enters it
// and expects the player (the code itself is never stored in this repo).
const ACCESS_CODE = process.env.ACCESS_CODE;
const closeOnTop = (page) =>
  page.evaluate(() => {
    const btn = [...document.querySelectorAll('button[aria-label="Close"]')].at(-1);
    if (!btn) return 'no ✕';
    const r = btn.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return btn.contains(hit) ? true : `covered by <${hit?.closest('header') ? 'header' : hit?.tagName.toLowerCase()}>`;
  });
for (const [device, width] of [['iphone', 390], ['phone', 390], ['desktop', 1280]]) {
  for (const from of ['episode', 'trailer']) {
    const page = await openSite(browser, { width, device });
    const tap = (loc) => (device === 'desktop' ? loc.click() : loc.tap());
    const opener = from === 'trailer' ? page.locator('#top button.btn-cta') : page.locator('#episodes .episode-thumb:not([disabled])').first();
    if (!(await opener.count())) {
      fail('player', `${device}: nothing to open the ${from} with`);
      await page.close();
      continue;
    }
    await opener.scrollIntoViewIfNeeded();
    await tap(opener);
    await page.waitForTimeout(300);
    const codeInput = page.locator('input[aria-invalid]');
    if (await codeInput.count()) {
      const onTop = await closeOnTop(page);
      if (onTop !== true) fail('player', `${device} ${from}: code dialog ✕ ${onTop}`);
      if (ACCESS_CODE) {
        await codeInput.fill(ACCESS_CODE);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1500);
        if (!(await page.locator('iframe[src*="player.vimeo"]').count())) fail('player', `${device} ${from}: ACCESS_CODE doesn't open the player`);
      } else {
        await tap(page.locator('button[aria-label="Close"]').last());
        await page.waitForTimeout(200);
        if (await codeInput.count()) fail('player', `${device} ${from}: ✕ doesn't close the code dialog`);
        await page.close();
        continue;
      }
    }
    const onTop = await closeOnTop(page);
    if (onTop !== true) fail('player', `${device} ${from}: ✕ ${onTop}`);
    else {
      await tap(page.locator('button[aria-label="Close"]').last());
      await page.waitForTimeout(200);
      if (await page.locator('iframe[src*="player.vimeo"]').count()) fail('player', `${device} ${from}: ✕ doesn't close the player`);
    }
    await page.close();
  }
}

console.log('routes');
for (const width of [390, 1280]) {
  const page = await openSite(browser, { route: 'reconstructions', width });
  if (page.errors.length) fail('routes', `/reconstructions @${width} console errors: ${page.errors.join(' | ')}`);
  if (!(await page.locator('#reconstructions').count())) fail('routes', `/reconstructions @${width} has no #reconstructions section`);
  if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) fail('routes', `/reconstructions @${width} horizontal scroll`);
  if (width === 1280) {
    await page.locator('header nav a[href$="#episodes"]').click();
    await page.waitForLoadState('networkidle');
    const ok = page.url().endsWith('#episodes') && (await page.locator('#episodes').count()) > 0;
    if (!ok) fail('routes', `Episodes link from /reconstructions went to ${page.url()}`);
  }
  await page.close();
}

// Header links from /reconstructions to a homepage section (/titanic/#details)
// must land on that section, not the top of the homepage: the section only
// exists once the app has rendered, after the browser's own jump.
for (const target of ['episodes', 'details']) {
  const page = await openSite(browser, { route: 'reconstructions', width: 1280 });
  await page.locator(`header a[href$="#${target}"]`).first().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  const top = await page.evaluate((t) => document.getElementById(t)?.getBoundingClientRect().top, target);
  if (top === undefined || Math.abs(top) > 120) fail('routes', `header link to #${target} from /reconstructions lands ${Math.round(top)}px off the section`);
  await page.close();
}

console.log('icons');
for (const theme of themes) {
  for (const lang of LANGS) {
    const page = await openSite(browser, { theme, lang });
    const r = await page.evaluate(async () => {
      const q = (s) => document.querySelector(s);
      const fav = q('link[rel="icon"]').href;
      const man = q('link[rel="manifest"]').href;
      const apple = q('link[rel="apple-touch-icon"]').href;
      const status = async (u) => (await fetch(u)).status;
      const mj = await (await fetch(man)).json();
      const bad = [];
      for (const u of [fav, man, apple, ...mj.icons.map((i) => new URL(i.src, man).href)]) if ((await status(u)) !== 200) bad.push(u);
      return {
        bad,
        fav: fav.split('/').pop(),
        color: q('meta[name="theme-color"]').content,
        title: q('meta[name="apple-mobile-web-app-title"]').content,
        mColor: mj.theme_color,
        mName: mj.short_name,
      };
    });
    const tag = `${theme}/${lang}`;
    if (r.bad.length) fail('icons', `${tag} missing: ${r.bad.join(', ')}`);
    if (r.color !== r.mColor) fail('icons', `${tag} theme-color ${r.color} ≠ manifest ${r.mColor}`);
    if (r.title !== r.mName) fail('icons', `${tag} home-screen title "${r.title}" ≠ manifest "${r.mName}"`);
    await page.close();
  }
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : '\nAll checks passed');
process.exit(failures.length ? 1 : 0);
