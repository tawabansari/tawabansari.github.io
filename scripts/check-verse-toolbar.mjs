// Run against the local Jekyll preview with FORQAN_TEST_PORT and CHROME_PATH.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:'+(process.env.FORQAN_TEST_PORT || 4000);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const errors=[];
try {
  for (const lang of ['fa','en']) {
    const page=await browser.newPage({viewport:{width:1512,height:824},reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('forqan-theme','dark'));
    const chapter=origin+'/quran-reflection/'+lang+'/003-al-imran/';
    await page.goto(chapter+'#ayah-094');
    const verse=page.locator('#ayah-094');
    const bar=verse.locator('.unified-verse-tools');
    const tip=page.locator('#header-purpose-tooltip');
    const center=async el=>el.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    await bar.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await center(bar);
    const controls=bar.locator(':scope > :is(button,a)');
    assert.equal(await controls.count(),9);
    const colors=async()=>verse.locator('.language-mirror-link,.quran-gooya-link,.copy-ayah-text,.ayah-quran-nav-button').evaluateAll(els=>
      els.map(el=>[el.className,getComputedStyle(el).color,el.matches(':disabled,[aria-disabled="true"]')]));
    const verifyColors=async dark=>{
      const rows=await colors();
      assert.equal(rows.length,4);
      for (const [name,color,disabled] of rows) {
        assert(!disabled,name);
        const channels=color.match(/\d+/g).map(Number);
        assert(dark?Math.min(...channels)>170:Math.max(...channels)<140,name+' '+color);
      }
    };
    await verifyColors(true);
    const seen=new Set();
    for (const el of await controls.all()) {
      const original=await el.getAttribute('title');
      await el.hover();
      await tip.waitFor();
      const text=await tip.innerText();
      assert.ok(lang==='fa'?/[\u0600-\u06ff]/.test(text):/[A-Za-z]/.test(text),text);
      seen.add(text);
      assert.equal(await el.getAttribute('title'),null,'No duplicate browser tooltip');
      await page.keyboard.press('Escape');
      await tip.waitFor({state:'hidden'});
      assert.equal(await el.getAttribute('title'),original);
    }
    assert.equal(seen.size,9);
    const reflection=bar.locator('.reflection-primary-toggle');
    await reflection.click();
    await verse.locator('details[data-type="reflection"][open]').waitFor({state:'attached'});
    await page.mouse.move(5,5);
    await reflection.hover();
    await tip.waitFor();
    assert.match(await tip.innerText(),lang==='fa'?/بستن/:/Hide/);
    await reflection.click();
    await tip.waitFor({state:'hidden'});
    const copy=bar.locator('.copy-ayah-text');
    await page.mouse.move(5,5);
    await copy.focus();
    await tip.waitFor();
    assert.match(await tip.innerText(),lang==='fa'?/کاپی.*تأویل/:/Copy.*reflection/);
    await copy.press('Enter');
    await page.locator('#verse-copy-options').waitFor();
    assert.equal(await page.locator('#verse-copy-options button').count(),2);
    assert(!await tip.isVisible());
    await page.keyboard.press('Escape');
    await bar.locator('.ayah-quran-nav-button').click();
    await page.locator('.quran-nav-drawer[aria-hidden="false"]').waitFor();
    await page.locator('.quran-nav-close').click();
    const gooya=bar.locator('.quran-gooya-link');
    assert.match(await gooya.getAttribute('href'),/qurangooya\.com\/qrn\/3_94\.html$/i);
    // Desktop Gooya opens an external tab. Check the target without leaving the preview.
    await gooya.evaluate(link=>link.addEventListener('click',event=>event.preventDefault(),{once:true}));
    await gooya.click();
    assert.equal(await gooya.getAttribute('target'),'_blank');
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await page.locator('#theme-toggle-btn').hover();
    await tip.waitFor();
    await page.locator('#theme-toggle-btn').click();
    await verifyColors(false);
    await bar.evaluate(node=>window.scrollBy({top:node.getBoundingClientRect().bottom-innerHeight+14,behavior:'instant'}));
    await copy.hover();
    await tip.waitFor();
    const box=await tip.boundingBox();
    assert(box.y+box.height<=(await copy.boundingBox()).y,'Tooltip flips above the bottom row');
    assert(box.x>=0 && box.x+box.width<=page.viewportSize().width);
    await page.setViewportSize({width:930,height:720});
    await verse.locator('.pdf-verse-actions .copy-ayah-text').hover();
    await tip.waitFor();
    await page.setViewportSize({width:1280,height:720});
    await bar.waitFor();
    await bar.locator('.language-mirror-link').click();
    await page.waitForURL(origin+'/quran-reflection/'+(lang==='fa'?'en':'fa')+'/003-al-imran/#ayah-094-reflection');
    await page.close();
    console.log('Passed desktop',lang,'contrast, nine hover labels, focus, dismissal, resize, and actions');
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    mobile.on('pageerror',e=>errors.push(e.message));
    await mobile.addInitScript(()=>localStorage.setItem('forqan-theme','dark'));
    await mobile.goto(chapter+'#ayah-094');
    const row=mobile.locator('#ayah-094 .pdf-verse-actions');
    await row.waitFor();
    await center(row);
    await row.locator('.quran-gooya-link').tap();
    await mobile.locator('#forqan-external-modal-cancel').tap();
    await row.locator('.copy-ayah-text').tap();
    await mobile.locator('#verse-copy-options').waitFor();
    assert(!await mobile.locator('#header-purpose-tooltip').isVisible());
    assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await mobile.close();
    console.log('Passed phone',lang,'tap controls, copy options and layout');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
