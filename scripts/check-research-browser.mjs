// Run against a built site on a loopback HTTP server. Chrome resolves *.localhost
// locally, so the same build can exercise the public route and the live tool.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const port = process.env.FORQAN_TEST_PORT || '4000';
const site = 'http://forqan.localhost:' + port;
const loopback = 'http://127.0.0.1:' + port;
const browser = await chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {})});
const errors = [];
const fits = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  'Horizontal overflow at ' + page.url() + ' on ' + page.viewportSize().width + 'px');

async function research(page, lang, local) {
  const en = lang === 'en';
  const base = local ? 'http://127.0.0.1:4072/' : site + '/research/verse-links/';
  const origin = local ? loopback : site;
  const chapter = language => origin + '/quran-reflection/' + language + '/002-al-baqarah/';
  await page.goto(chapter(lang) + '#ayah-002');
  const shortcut = page.locator('.local-research-shortcut');
  const target = base + '?lang=' + lang + '#2:2';
  assert.equal(await shortcut.getAttribute('href'), target);
  for (const suffix of ['-cross-reference', '-reflection']) {
    await page.goto(chapter(lang) + '#ayah-002' + suffix);
    await page.locator('#ayah-002' + suffix + '[open]').waitFor({state:'attached'});
    assert.equal(await shortcut.getAttribute('href'), target);
  }
  if (en && !local) {
    // Reproduce the original journey through the Persian reflection's English link.
    await page.goto(chapter('fa') + '#ayah-002');
    await page.locator('#ayah-002 a.language-mirror-link[href$="#ayah-002-reflection"]').click();
    await page.waitForURL(chapter('en') + '#ayah-002-reflection');
    assert.equal(await shortcut.getAttribute('href'), target);
  }
  const [tool] = await Promise.all([page.context().waitForEvent('page'), shortcut.click()]);
  await tool.locator('#selected:not(:empty)').waitFor();
  assert.equal(tool.url(), target);
  assert.equal(await tool.locator('html').getAttribute('dir'), en ? 'ltr' : 'rtl');
  assert.equal(await tool.locator('html').getAttribute('lang'), lang);
  assert.equal(await tool.locator('#selected').textContent(), en ? 'Al-Baqarah 2:2' : 'البقره ۲:۲');
  assert.equal(await tool.locator('#lookup button').textContent(), en ? 'Look up verse' : 'بررسی آیه');
  assert.equal(await tool.locator('#home').isVisible(), !local);
  if (!local) assert.equal(await tool.locator('#home a').getAttribute('href'), '/' + lang + '/');
  assert.equal(await tool.locator('#language').inputValue(), '');
  assert.equal(await tool.locator('#incoming .edge, #outgoing .edge').first().locator('blockquote').first().getAttribute('lang'), lang);
  await fits(tool);
  await tool.locator('#reference').fill('۳:۱۳');
  await tool.locator('#lookup button').click();
  assert.equal(tool.url(), base + '?lang=' + lang + '#3:13');
  await tool.locator('#language').selectOption(en ? 'fa' : 'en');
  assert.equal(await tool.locator('html').getAttribute('lang'), lang);
  assert.ok(await tool.locator('.edge blockquote').count() > 0);
  assert.equal(await tool.locator('.edge blockquote[lang="' + lang + '"]').count(), 0);
  await tool.locator('#theme').click();
  assert.equal(await tool.locator('#theme').textContent(), en ? 'Light mode' : 'نمای روشن');
  await tool.locator('.audit summary').click();
  await tool.locator('#review-scope').selectOption('all');
  await fits(tool);
  await tool.close();
}

async function wordBox(page, lang) {
  await page.goto(site + '/quran-reflection/' + lang + '/003-al-imran/#ayah-013');
  const word = page.locator('#ayah-013 [data-word="لَعِبرَةً"]');
  await word.click();
  const popup = page.locator('.root-popover.show');
  await popup.waitFor();
  const text = await popup.innerText();
  assert.doesNotMatch(text, /not yet available|آماده نیست/);
  for (const attr of ['data-root-meaning', 'data-context']) assert.ok(text.includes(await word.getAttribute(attr)));
  assert.equal(await popup.locator('.root-popover-link').getAttribute('href'), '/quran-terminology/' + lang + '/roots/ayn-b-r/');
}

async function search(page) {
  await page.goto(site + '/search/?q=2%3A2&lang=fa&type=Quran');
  for (const lang of ['fa', 'en']) {
    await page.locator('.search-result a').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.locator('.library-header').count(), 1);
    assert.equal(await page.locator('.library-primary a[href="/' + lang + '/principles/"]').count(), 1);
    assert.equal(await page.locator('.library-search-link').innerText(), lang === 'fa' ? 'جستجو' : 'Search');
    assert.equal(await page.locator('.forqan-pathway').getAttribute('lang'), lang);
    assert.equal(await page.locator('.forqan-pathway-current').innerText(), lang === 'fa' ? 'جستجو در فرقان' : 'Search Forqan');
    assert.equal(await page.locator('.site-footer a[href="https://tabsira.forqan.co/' + lang + '"]').count(), 1);
    assert.equal(await page.locator('#archive-query').inputValue(), '2:2');
    assert.equal(await page.locator('#search-type').inputValue(), 'Quran');
    assert.equal(await page.locator('.display-settings').getAttribute('dir'), lang === 'fa' ? 'rtl' : 'ltr');
    assert.ok((await page.locator('.search-result a').first().getAttribute('href')).includes('/' + lang + '/002-al-baqarah/#ayah-002'));
    await fits(page);
    if (lang === 'fa') await page.locator('.language-switcher [data-language="en"]').click();
  }
  await page.locator('#search-language').selectOption('fa');
  await page.waitForURL(/lang=fa/);
  assert.equal(await page.locator('#archive-query').inputValue(), '2:2');
  await page.goto(site + '/search/?q=ایمان');
  assert.equal(await page.locator('html').getAttribute('lang'), 'fa');
}

try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({viewport: {width, height: 860}, reducedMotion: 'reduce'});
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    const page = await context.newPage();
    for (const lang of ['en', 'fa']) {
      await research(page, lang, false);
      if (process.argv.includes('--local')) await research(page, lang, true);
      await wordBox(page, lang);
      console.log('Passed verse routing, research interface, evidence filters and 3:13 word box', lang, width);
    }
    await search(page);
    console.log('Passed bilingual search and language switches', width);
    await context.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
