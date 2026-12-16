// Run against the fully built preview on loopback with FORQAN_TEST_PORT and CHROME_PATH.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin = 'http://127.0.0.1:'+(process.env.FORQAN_TEST_PORT || '4000');
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const errors = [];
const fits = async page => assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),page.url()+' overflows');
try {
  for (const width of [1280,390,320]) {
    for (const lang of ['en','fa']) {
      const mobile = width < 720;
      const context = await browser.newContext({viewport:{width,height:850},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
      context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      if (width===320) await page.addInitScript(()=>localStorage.setItem('forqan-theme','dark'));
      const researchRequests = [];
      page.on('request',r=>{if (r.url().includes('/research/verse-links/index.json')) researchRequests.push(r.url());});
      await page.goto(origin+'/search/?lang='+lang);
      const scope = page.locator('#search-type');
      const query = page.locator('#archive-query');
      const card = page.locator('#search-results .search-result').first();
      const links = card.locator('.verse-connections');
      await scope.selectOption('Connections');
      await query.fill(lang==='fa'?'۳:۱۰۳':'3:103');
      await query.press('Enter');
      await links.locator('details[open] .verse-connection-list a').first().waitFor();
      await fits(page);
      assert.equal(await page.locator('#results-Connections .search-result').count(),1);
      const researchURL = '/research/verse-links/?lang='+lang+'#3:103';
      assert.equal(await links.locator('.verse-research-link').getAttribute('href'),researchURL);
      if (mobile) {
        await links.scrollIntoViewIfNeeded();
        await page.locator('.back-to-top.show').waitFor();
        const bounds = await links.evaluate(row=>{
          const arrow = document.querySelector('.back-to-top').getBoundingClientRect();
          const right = Math.max(...[...row.querySelectorAll('.verse-connection-list a')].map(a=>a.getBoundingClientRect().right));
          return {right,arrow:arrow.left};
        });
        assert.ok(bounds.right<=bounds.arrow,'Reference and back-to-top bounds '+JSON.stringify(bounds));
      }
      if (process.env.FORQAN_SCREENSHOTS) {
        await links.scrollIntoViewIfNeeded();
        await page.screenshot({path:process.env.FORQAN_SCREENSHOTS+'/links-'+lang+'-'+width+'.png'});
      }
      const lists = links.locator('.verse-connection-list');
      const refs = await lists.evaluateAll(rows=>rows.map(row=>Array.from(row.querySelectorAll('a'),a=>a.getAttribute('href'))));
      assert.ok(refs[0].includes('/quran-reflection/'+lang+'/002-al-baqarah/#ayah-027'));
      for (const row of refs) assert.equal(new Set(row).size,row.length);
      assert.deepEqual(researchRequests,[],'Search never downloads the evidence archive');
      const [tool] = await Promise.all([context.waitForEvent('page'),links.locator('.verse-research-link').click()]);
      await tool.locator('#selected:not(:empty)').waitFor();
      assert.equal(tool.url(),origin+researchURL);
      for (const [i,dir] of ['incoming','outgoing'].entries()) {
        const count = await tool.locator('#'+dir+' .edge').count();
        assert.equal(refs[i]?.length || 0,count);
        assert.ok((await links.locator('summary').textContent()).includes(count.toLocaleString(lang)));
      }
      await tool.close();
      const panel = page.locator('dialog.study-reading-panel[open]');
      await lists.first().locator('a').first().click();
      await panel.locator('iframe').waitFor();
      assert.equal(await panel.locator('[data-panel-open]').getAttribute('href'),origin+refs[0][0]);
      await panel.locator('[data-panel-close]').click();
      await panel.waitFor({state:'hidden'});
      await links.locator('summary').click();
      const word = card.locator('.word-link[data-learn-more$="/roots/a-l-h/"]').first();
      await word.scrollIntoViewIfNeeded();
      if (mobile) await word.tap(); else await word.press('Enter');
      const popup = page.locator('.root-popover.show');
      await popup.waitFor();
      for (const attr of ['data-context','data-root-meaning']) assert.ok((await popup.innerText()).includes(await word.getAttribute(attr)));
      await fits(page);
      const before = await page.evaluate(()=>[location.href,scrollY]);
      await popup.locator('.root-popover-link[href$="/roots/a-l-h/"]').click();
      await panel.locator('iframe').waitFor();
      assert.ok((await panel.locator('[data-panel-open]').getAttribute('href')).endsWith('/quran-terminology/'+lang+'/roots/a-l-h/'));
      await panel.locator('[data-panel-close]').click();
      await panel.waitFor({state:'hidden'});
      assert.deepEqual(await page.evaluate(()=>[location.href,scrollY]),before);
      assert.equal(await scope.inputValue(),'Connections');
      await page.keyboard.press('Escape');
      await scope.selectOption('');
      await page.locator('#results-Quran .word-link').first().waitFor();
      await query.fill('fasting');
      await query.press('Enter');
      await page.locator('#results-Roots .search-result').first().waitFor();
      assert.equal(await page.locator('.search-result-group').first().getAttribute('id'),'results-Quran');
      await fits(page);
      if (process.env.FORQAN_SCREENSHOTS) {
        await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});return document.fonts.ready;});
        await page.screenshot({path:process.env.FORQAN_SCREENSHOTS+'/search-'+lang+'-'+width+'.png'});
      }
      await page.locator('#results-Quran .library-more').click();
      await page.locator('#results-Quran .search-result').nth(3).locator('.word-link[aria-controls="root-popover"]').first().waitFor();
      await page.locator('#search-result-navigation button').click();
      await page.locator('#results-Connections .search-result').first().waitFor();
      assert.equal(await page.locator('.search-result:not([data-kind="Quran"])').count(),0);
      assert.equal(await page.locator('.search-result:not(:has(.verse-connections summary))').count(),0);
      await scope.selectOption('Roots');
      await page.locator('#results-Roots h3 a').first().click();
      await panel.locator('iframe').waitFor();
      await page.goBack();
      await panel.waitFor({state:'hidden'});
      assert.equal(await scope.inputValue(),'Roots');
      assert.equal(await query.inputValue(),'fasting');
      await scope.selectOption('Arabic');
      await query.fill('وَلِيّ');
      await query.press('Enter');
      await page.locator('#results-Quran .word-link mark').first().waitFor();
      await fits(page);
      await scope.selectOption('Independent');
      await query.fill('salah');
      await query.press('Enter');
      await page.locator('#results-Independent a[href*="salat-in-the-quran"]').first().waitFor();
      assert.equal(await page.locator('.search-result:not([data-kind="Articles"],[data-kind="Terminology"])').count(),0);
      await scope.selectOption('Quran');
      await query.fill(lang==='fa'?'اسلام':'Islam');
      await query.press('Enter');
      const verseGroup=page.locator('#results-Quran');
      const filter=name=>verseGroup.locator('[data-filter="'+name+'"]');
      await filter('word').waitFor();
      assert.ok((await filter('word').innerText()).includes((8).toLocaleString(lang)));
      assert.ok((await filter('related').innerText()).includes((119).toLocaleString(lang)));
      assert.ok((await card.locator('h3 a').getAttribute('href')).endsWith('#ayah-019'));
      const marked=card.locator('.word-link[data-learn-more$="/roots/s-l-m/"] mark');
      await marked.waitFor();
      assert.equal(await card.locator('.verse-translation mark').innerText(),lang==='fa'?'تسلیم شدن':'submission');
      assert.equal(await page.locator('.search-source [lang]:visible').getAttribute('lang'),lang);
      await fits(page);
      if (process.env.FORQAN_SCREENSHOTS) {
        await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});return document.fonts.ready;});
        await page.screenshot({path:process.env.FORQAN_SCREENSHOTS+'/islam-'+lang+'-'+width+'.png'});
      }
      if (mobile) await marked.tap(); else await marked.click();
      await popup.locator('.root-popover-link[href$="/roots/s-l-m/"]').waitFor();
      await page.keyboard.press('Escape');
      await filter('word').click();
      await verseGroup.locator('.library-more').click();
      await verseGroup.locator('.search-result').nth(7).waitFor();
      assert.equal(await verseGroup.locator('.search-result').count(),8);
      const hujurat=verseGroup.locator('article:has(a[href*="049-al-hujurat"])');
      assert.equal(await hujurat.locator('.word-link mark').count(),2);
      assert.equal(await hujurat.locator('.verse-translation mark').count(),2);
      await filter('related').click();
      await verseGroup.locator('.search-result[data-match="root"]').first().waitFor();
      assert.equal(await verseGroup.locator('.search-result[data-match="text"]').count(),0);
      await fits(page);
      await filter('all').click();
      await marked.waitFor();
      await scope.selectOption('Translation');
      await verseGroup.locator('.verse-translation mark').first().waitFor();
      assert.equal(await verseGroup.locator('.word-link mark,.verse-filters').count(),0);
      assert.equal(await verseGroup.locator('.search-result').count(),lang==='fa'?3:1);
      await fits(page);
      await scope.selectOption('Arabic');
      await marked.waitFor();
      assert.equal(await verseGroup.locator('.verse-filters button').count(),3);
      await fits(page);
      await context.close();
      console.log('Passed',lang,width,'word boxes, Arabic forms, translations, filters and 3:103 incoming/outgoing',refs.map(r=>r.length));
    }
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
