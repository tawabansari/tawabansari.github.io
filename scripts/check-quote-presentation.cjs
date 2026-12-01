// Source-based browser checks for shared quotation presentation. No build mutation.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 for(const lang of ['fa','en'])for(const kind of ['reflection','article','principle'])for(const width of [1440,390])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:1050}});
  await page.route('http://preview.test/**',async route=>{
   const pathname=new URL(route.request().url()).pathname;let p=path.join(root,pathname);
   if(!fs.existsSync(p))p=path.join(root,'_site',pathname);
   if(fs.existsSync(p)&&fs.statSync(p).isFile())await route.fulfill({path:p});else await route.fulfill({status:404,body:''});
  });
  const built=fs.readFileSync(path.join(root,`_site/quran-reflection/${lang}/003-al-imran/index.html`),'utf8');
  const styles=[...built.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g),...built.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m=>m[0]).join('\n');
  let source,selector;
  if(kind==='reflection'){source=fs.readFileSync(path.join(root,`quran-reflection/${lang}/003-al-imran/units/059.html`),'utf8');selector='.ayah-block';}
  else {const url=kind==='article'?`${lang}/articles/polygamy-in-quran`:`${lang}/principles/the-authority-of-clear-foundational-verses`;source=fs.readFileSync(path.join(root,'_site',url,'index.html'),'utf8');selector=kind==='article'?'.shared-verse':'.principle-verse';}
  await page.setContent(`<html lang="${lang}" dir="${lang==='fa'?'rtl':'ltr'}" data-forqan-theme="${theme}"><head><base href="http://preview.test/">${styles}<link rel="stylesheet" href="/assets/css/shared-quran.css"><link rel="stylesheet" href="/assets/css/principles.css"><link rel="stylesheet" href="/assets/css/verse-typography.css"></head><body><main id="main-content" class="container"></main></body></html>`);
  await page.evaluate(({source,selector,kind})=>{const node=new DOMParser().parseFromString(source,'text/html').querySelector(selector);if(!node)throw Error('Missing fixture '+selector);document.querySelector('main').append(node);document.querySelectorAll('details').forEach(e=>e.open=true);}, {source,selector,kind});
  const openingSource=fs.readFileSync(path.join(root,`quran-reflection/${lang}/003-al-imran/index.html`),'utf8');
  await page.evaluate(source=>{
   const a=new DOMParser().parseFromString(source,'text/html').querySelector('p.arabic-text');
   const opening=document.createElement('section');opening.id='opening-fixture';
   opening.append(a.cloneNode(true),a.nextElementSibling.cloneNode(true));
   document.querySelector('main').prepend(opening);
  },openingSource);
  const openingBefore=await page.locator('#opening-fixture').evaluate(e=>({html:e.innerHTML,sizes:[...e.children].map(p=>getComputedStyle(p).fontSize)}));
  const before=await page.locator('main').evaluate(e=>({buttons:[...e.querySelectorAll('button')].map(x=>x.outerHTML),arabic:[...e.querySelectorAll('p.arabic-text')].map(x=>x.textContent),links:[...e.querySelectorAll('a')].map(x=>x.getAttribute('href')).sort()}));
  await page.evaluate(async()=>{const m=await import('/assets/js/reflection-quotes.mjs');m.formatReflectionQuotes();});
  await page.evaluate(()=>document.fonts.ready);
  assert.deepEqual(await page.locator('#opening-fixture').evaluate(e=>({html:e.innerHTML,sizes:[...e.children].map(p=>getComputedStyle(p).fontSize)})),openingBefore,'Opening basmala and translation remain unchanged');
  const formatted=await page.locator('main').innerHTML();
  await page.evaluate(async()=>{(await import('/assets/js/reflection-quotes.mjs')).formatReflectionQuotes();});
  assert.equal(await page.locator('main').innerHTML(),formatted,'Idempotent formatting');
  const result=await page.locator('main').evaluate(e=>{
   const a=e.querySelector('.reflection-quote-arabic'),t=e.querySelector('.reflection-quote-translation');
   return {buttons:[...e.querySelectorAll('button')].map(x=>x.outerHTML),arabic:[...e.querySelectorAll('p.arabic-text')].map(x=>x.textContent),links:[...e.querySelectorAll('a')].map(x=>x.getAttribute('href')).sort(),a:parseFloat(getComputedStyle(a).fontSize),t:parseFloat(getComputedStyle(t).fontSize),color:getComputedStyle(t).color,italic:getComputedStyle(t).fontStyle,reference:t.lastElementChild.className,marked:!!t.querySelector('.with-quotation-marks'),overflow:document.documentElement.scrollWidth>innerWidth,mainUntouched:!e.querySelector('.ayah-block > .arabic-text.reflection-quote-arabic')};
  });
  assert.deepEqual(result.buttons,before.buttons);assert.deepEqual(result.arabic,before.arabic);assert.deepEqual(result.links,before.links);
  assert.ok(Math.abs(result.a/result.t-7/6)<.01,JSON.stringify({lang,kind,width,theme,result}));
  assert.equal(result.italic,'normal');assert.ok(result.reference.includes('reflection-quote-citation'));assert.ok(result.marked);assert.ok(result.mainUntouched);assert.equal(result.overflow,false);
  assert.equal(result.color,theme==='dark'?'rgb(217, 188, 150)':'rgb(118, 84, 56)');
  if(kind==='reflection')assert.equal(await page.locator('.reflection-table-scroll').count(),1);
  if(process.env.QUOTE_SCREENSHOTS){fs.mkdirSync(process.env.QUOTE_SCREENSHOTS,{recursive:true});await page.locator(kind==='reflection'?'.reflection-table-scroll':'.reflection-quote-arabic').first().scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.QUOTE_SCREENSHOTS,`${kind}-${lang}-${width}-${theme}.png`)});}
  console.log('PASS',lang,kind,width,theme);await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
