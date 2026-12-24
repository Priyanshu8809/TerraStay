// Optional browser regression checks. Install Playwright as described in the README.
'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { once } = require('node:events');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { createServer } = require('../server');
const { today, shift } = require('../js/stay');

async function run(browser, url, width, local) {
  const page = await browser.newPage({
    viewport: { width, height: width === 375 ? 812 : 960 },
    hasTouch: width < 900, reducedMotion: 'reduce', locale: 'en-IN', timeZoneId: 'Asia/Kolkata'
  });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()); });
  const $ = selector => page.locator(selector);
  const click = selector => $(selector).click();
  const text = selector => $(selector).innerText();
  const fits = async () => assert.equal(await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth), true);

  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length), 3);
  await fits();
  if (width < 900) {
    await $('.menu-toggle').tap();
    assert.ok(await $('#nav').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await $('#nav').isHidden());
    await $('.menu-toggle').tap();
    await $('#nav a[href="#cabins"]').tap();
    assert.ok(await $('#nav').isHidden());
    assert.match(page.url(), /#cabins$/);
  }
  await click('[data-slide="1"]');
  assert.match(await text('#caption'), /Coorg/);
  await click('#hero-link');
  assert.equal(await $('#cabin').inputValue(), 'coorg');
  await click('[data-slide="-1"]');
  assert.match(await text('#caption'), /Wayanad/);
  await click('.filters button:last-child');
  assert.equal(await $('.card:visible').count(), 1);
  await fits();
  await click('.card:visible .card-plan');
  assert.equal(await $('#cabin').inputValue(), 'kodaikanal');
  await click('.filters button:first-child');
  assert.equal(await $('.card:visible').count(), 3);

  for (const id of ['trail', 'study', 'breakfast']) {
    await click(`[data-photo="${id}"]`);
    assert.equal(await $('#exp-photo').getAttribute('src'), `assets/images/${id}.webp`);
    assert.equal(await $('.exp-row p:visible').count(), 1);
  }

  const year = Number(today().slice(0, 4)) + 1;
  assert.equal(await $('#arrival').getAttribute('min'), today());
  assert.equal(await $('#arrival').getAttribute('max'), year + '-12-30');
  await $('#arrival').fill(year + '-12-30');
  assert.equal(await $('#departure').getAttribute('max'), year + '-12-31');
  assert.equal(await $('#departure').inputValue(), year + '-12-31');
  assert.equal(await $('#nights').inputValue(), '1');
  assert.ok(await $('[aria-label="More nights"]').isDisabled());
  assert.ok(await $('#inquire').isEnabled());
  await $('#departure').fill((year + 1) + '-01-01');
  assert.ok(await $('#inquire').isDisabled());
  assert.equal(await text('#total'), '—');
  assert.equal(await $('#departure').getAttribute('aria-invalid'), 'true');
  await $('#arrival').fill((year + 1) + '-01-12');
  assert.ok(await $('#inquire').isDisabled());
  assert.equal(await $('#arrival').getAttribute('aria-invalid'), 'true');
  await $('#arrival').fill((year - 1) + '-12-31');
  assert.equal(await $('#departure').inputValue(), year + '-01-01');
  assert.ok(await $('[aria-label="More nights"]').isEnabled());
  await fits();

  // The first Monday in January is a maintenance night for Mistwood.
  let monday = year + '-01-01';
  while (new Date(monday).getUTCDay() !== 1) monday = shift(monday, 1);
  await $('#cabin').selectOption('wayanad');
  await $('#arrival').fill(monday);
  assert.match(await text('#inquire'), /alternatives/);
  await click('#next-date');
  assert.equal(await $('#arrival').inputValue(), shift(monday, 1));
  await $('#arrival').fill(year + '-01-10');
  assert.equal(await $('#departure').getAttribute('min'), year + '-01-11');
  assert.equal(await $('#departure').getAttribute('max'), year + '-01-24');
  for (const date of ['-01-09', '-01-10', '-01-25']) {
    await $('#departure').fill(year + date);
    assert.ok(await $('#inquire').isDisabled());
    assert.equal(await text('#total'), '—');
  }
  await $('#departure').fill(year + '-01-12');
  for (const count of ['0', '-1', '1.5', '3']) {
    await $('#guests').fill(count);
    assert.ok(await $('#inquire').isDisabled());
  }
  await $('#guests').fill('1');
  assert.ok(await $('[aria-label="Fewer guests"]').isDisabled());
  await click('[aria-label="More guests"]');
  assert.ok(await $('[aria-label="More guests"]').isDisabled());
  for (const count of ['0', '1.5', '15']) {
    await $('#nights').fill(count);
    assert.ok(await $('#inquire').isDisabled());
    assert.equal(await text('#total'), '—');
  }
  await $('#nights').fill('1');
  assert.equal(await $('#departure').inputValue(), year + '-01-11');
  assert.ok(await $('[aria-label="Fewer nights"]').isDisabled());
  await click('[aria-label="More nights"]');
  assert.equal(await $('#departure').inputValue(), year + '-01-12');
  await click('input[value="trek"]');
  await click('input[value="dinner"]');
  assert.equal(await text('#total'), '₹17,850');
  await $('#cabin').selectOption('coorg');
  await click('[aria-label="More guests"]');
  await click('[aria-label="More guests"]');
  await $('#departure').fill(year + '-01-24');
  assert.equal(await text('#total'), '₹1,23,060');
  assert.equal(await $('#nights').inputValue(), '14');
  assert.equal(await $('#guests').inputValue(), '4');
  assert.ok(await $('[aria-label="More nights"]').isDisabled());
  assert.ok(await $('[aria-label="More guests"]').isDisabled());
  await $('#cabin').selectOption('kodaikanal');
  assert.equal(await $('#guests').inputValue(), '3');
  assert.match(await text('#count-hint'), /3/);
  await $('#cabin').selectOption('wayanad');
  assert.equal(await $('#guests').inputValue(), '2');
  assert.equal(await text('#total'), '₹99,750');
  await fits();
  await click('#inquire');
  await click('#submit');
  assert.match(await text('#form-error'), /name/);
  await $('input[name="name"]').fill('Test Guest');
  await $('input[name="email"]').fill('invalid');
  await click('#submit');
  assert.match(await text('#form-error'), /email/);
  for (const email of ['guest@example.com', 'guest@gmail.com.test']) {
    await $('input[name="email"]').fill(email);
    await click('#submit');
    assert.match(await text('#form-error'), /@gmail\.com/);
  }
  await $('input[name="email"]').fill('demo.guest+stay@gmail.com');
  await click('#submit');
  await $('#outcome').waitFor({ state: 'visible' });
  assert.match(await $('#draft').inputValue(), /₹99,750/);
  assert.match(await text('#dialog-title'), local ? /saved/ : /draft/);
  assert.match(await $('#mail').getAttribute('href'), /^mailto:/);
  await fits();
  await page.keyboard.press('Escape');
  await click('[data-story="1"]');
  assert.match(await text('figure:visible'), /Rohan/);
  await click('[data-story="-1"]');
  await click('details:first-child summary');
  assert.ok(await $('details:first-child p').isVisible());
  await click('#contact');
  assert.match(await text('#summary'), /getting here/);
  await $('input[name="name"]').fill('Test Guest');
  await $('input[name="email"]').fill('guest@other.example');
  await click('#submit');
  assert.match(await text('#form-error'), /@gmail\.com/);
  await click('.dismiss');
  await click('.back-top');
  await fits();
  const broken = await page.evaluate(() => Array.from(document.images)
    .filter(img => img.complete && !img.naturalWidth).map(img => img.src));
  assert.deepEqual(broken, []);
  assert.deepEqual(errors, []);
  console.log(width, local ? 'Local server' : 'Portable HTML', 'passed');
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || undefined });
  const inbox = await fs.mkdtemp(path.join(os.tmpdir(), 'terrastay-browser-'));
  const server = createServer(inbox);
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const fileUrl = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
    const localUrl = 'http://127.0.0.1:' + server.address().port;
    for (const width of [375, 768, 1440]) await run(browser, fileUrl, width, false);
    await run(browser, localUrl, 375, true);
    const entries = await fs.readFile(path.join(inbox, 'inquiries.jsonl'), 'utf8');
    assert.equal(JSON.parse(entries).stay.estimatedINR, 99750);
  } finally {
    await browser.close();
    server.close();
    await fs.rm(inbox, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
