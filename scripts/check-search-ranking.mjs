import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {normalize,selectPassage,highlightedParts} from '../assets/js/search-utils.mjs';
import {rankResults,parseReference,referenceResults,arabicResults,resultGroups} from '../assets/js/search-ranking.mjs';

const site = path.resolve(process.argv[2] || '_site'), lang = process.argv[3];
if (!lang) {
  // Pagefind's WASM state is language-specific. Exercise each language in an
  // independent runtime, like the real language switch in the browser.
  for (const language of ['en','fa']) {
    const run = spawnSync(process.execPath,[import.meta.filename,site,language],{stdio:'inherit'});
    assert.equal(run.status,0,language+' search regressions');
  }
} else {
  const read = async file => JSON.parse(await fs.readFile(path.join(site,file),'utf8'));
  const version = await read('assets/data/search-version.json');
  const catalog = await read(version.catalogs[lang]);
  const graph = await read('research/verse-links/index.json');
  const verses = catalog.records.filter(r=>r.kind==='Quran');
  const forms=catalog.lexicon.forms;
  const notice=await fs.readFile(path.join(site,'assets/data/morphology-notice.txt'),'utf8');
  assert(notice.includes('Copyright (C) 2011 Kais Dukes') && notice.includes('GNU General Public License'));
  let unclassified=0;
  for (const verse of verses) {
    const tokens=verse.arabicSearch.split(' ');
    assert.equal(verse.buttonAt?.length ?? verse.wordForms.length,tokens.length,'Position map for '+verse.url);
    for (const id of verse.wordForms) {
      if (!id) continue;
      const [root,,role]=forms[id];
      assert(verse.roots.includes(root),'Root belongs to the reader in '+verse.url);
      if (!role) unclassified++;
    }
  }
  if (unclassified) console.warn(lang,unclassified,'word positions use the reader root without a verified pattern.');
  const refs = new Set(verses.map(r=>r.chapter+':'+r.verseNumber));
  const connected = new Set();
  for (const verse of verses) {
    const ref = verse.chapter+':'+verse.verseNumber;
    assert.equal(verse.url,graph.nodes[ref].urls[lang]);
    for (const dir of ['incoming','outgoing']) {
      const links = verse[dir] || [];
      assert.equal(links.length,new Set(links).size,'No duplicate links at '+ref);
      assert(links.every(id=>refs.has(id) && id!==ref));
      assert.deepEqual(links.map(id=>dir==='incoming'?id+'>'+ref:ref+'>'+id),graph[dir][ref] || []);
      if (links.length) connected.add(verse.id);
    }
  }
  const imran = parseReference('۳:۱۰۳',catalog.surahs);
  const [selected] = referenceResults(imran,catalog,'Connections');
  assert(selected.incoming.includes('2:27'));
  assert(referenceResults(imran,catalog,'Roots').some(r=>r.root==='a-l-h'));
  const unlinked = verses.find(r=>!connected.has(r.id));
  if (unlinked) assert.deepEqual(referenceResults(parseReference(unlinked.chapter+':'+unlinked.verseNumber,catalog.surahs),catalog,'Connections'),[]);
  assert(catalog.records.some(r=>r.kind==='Quran' && r.chapter===28 && r.verseNumber===45),'Translation-only regression fixture exists');
  const arabic = arabicResults(catalog,'ولی');
  assert(arabic.some(r=>r.chapter===2 && r.verseNumber===107),'Arabic wali verse found');
  for (const verse of [5,27,39,64,83,86]) {
    assert(!arabic.some(r=>r.chapter===2 && r.verseNumber===verse),'No substring false positive in 2:'+verse);
  }
  assert(arabic.every(r=>r.arabicSearch.split(' ').includes(normalize('ولي'))),'Every result contains the complete word');
  const mixed = 'أُولَٰئِكَ تَوَلَّيْتُمْ وَلِيٍّ';
  assert.deepEqual(highlightedParts(mixed,'ولی',true).filter(p=>p.match).map(p=>p.text),['وَلِيٍّ'],'Only the complete Arabic word is highlighted');
  const fixture = {records:[{id:'whole',kind:'Quran',arabicSearch:normalize('من ولي ولا نصير')},{id:'partial',kind:'Quran',arabicSearch:normalize('من اوليك ولا نصير')}]};
  assert.deepEqual(arabicResults(fixture,'"من ولي"').map(r=>r.id),['whole'],'Phrase respects word boundaries');

  assert(!arabic.some(r=>r.chapter===28 && r.verseNumber===45),'Translation-only wali excluded');
  assert.deepEqual(arabicResults(catalog,'وَلِيّ').map(r=>r.id),arabic.map(r=>r.id),'Diacritics and Persian ya');
  assert.deepEqual(arabicResults(catalog,'كُلّ').map(r=>r.id),arabicResults(catalog,'کل').map(r=>r.id),'Arabic and Persian kaf');
  assert.equal(arabicResults(catalog,'fasting').length,0,'No semantic expansion in Arabic scope');
  const original = 'مِن وَلِيٍّ وَلَا نَصِيرٍ';
  const marked = highlightedParts(original,'ولی');
  assert.equal(marked.map(p=>p.text).join(''),original,'Highlight preserves original text');
  assert(marked.some(p=>p.match && p.text==='وَلِيٍّ'),'Highlight matches diacritics');
  assert(!highlightedParts(original,'').some(p=>p.match),'No empty-query highlighting');
  globalThis.document = {currentScript:null,querySelector:()=>({getAttribute:()=>lang})};
  globalThis.fetch = async input => {
    const url = new URL(String(input),'http://localhost');
    return new Response(await fs.readFile(path.join(site,decodeURIComponent(url.pathname))));
  };
  const engine = await import(pathToFileURL(path.join(site,'pagefind/pagefind.js')));
  await engine.options({basePath:'http://localhost/pagefind/',baseUrl:'/',noWorker:true});
  const docs = new Map((await engine.search(null)).results.map(r=>[r.id,r]));
  const opening = referenceResults(parseReference('1:1',catalog.surahs),catalog)[0];
  assert.equal((await docs.get(opening.id).data()).meta.translation,lang==='fa'
    ? 'به نام آن معبود یگانه؛ فرارحمن، با رحمت فراگیر؛ فرارحیم، با رحمت ویژه.'
    : 'In the name of The God, the Entirely Merciful, the Especially Merciful.');
  for (const ref of ['1:1','2:29','3:103']) {
    const record=referenceResults(parseReference(ref,catalog.surahs),catalog)[0];
    const {meta}=await docs.get(record.id).data();
    const boxes=JSON.parse(meta.boxes);
    assert(boxes.length);
    let cursor=0;
    for (const [start,end,box] of boxes) {
      assert(start>=cursor && end>start && end<=meta.arabic.length);
      assert(!normalize(meta.arabic.slice(cursor,start)),'Only non-word signs outside word boxes');
      if (box['learn-more']?.endsWith('/roots/a-l-h/')) {
        assert(box['root-meaning'] && box.context);
        assert.equal(box['learn-more'],'/quran-terminology/'+lang+'/roots/a-l-h/');
      }
      cursor=end;
    }
    assert(!normalize(meta.arabic.slice(cursor)));
  }
  const search = async (query,section='') => {
    const found = await engine.search(normalize(query));
    const hits = found.results.map(({id,score,words})=>({id,score,words}));
    assert(hits.every(hit=>catalog.records.some(r=>r.id===hit.id)),'Every result maps to lightweight catalog metadata');
    return {found,ranked:rankResults(hits,catalog,query,section)};
  };
  const refOf=r=>r.chapter+':'+r.verseNumber;
  const islam=rankResults([],catalog,'اسلام','Arabic');
  const islamRefs=['3:19','3:85','5:3','6:125','9:74','39:22','49:17','61:7'];
  assert.deepEqual(islam.filter(r=>r.tier===0).map(refOf),islamRefs);
  assert.equal(islam.length,127);
  assert.deepEqual(new Set(islam.map(refOf)),new Set(verses.filter(r=>r.roots.includes('s-l-m')).map(refOf)));
  assert.deepEqual([...new Set(islam.map(r=>r.tier))],[0,1,2,3]);
  assert(islam.every((r,i)=>!i || r.tier>=islam[i-1].tier));
  for (const record of islam) {
    const indices=[...record.primary,...record.related];
    const expected=record.wordForms.flatMap((id,i)=>catalog.lexicon.forms[id]?.[0]==='s-l-m'?[i]:[]);
    assert.deepEqual(indices.sort((a,b)=>a-b),expected,'Highlight each matching word in '+refOf(record));
    if (!record.tier) assert(record.aligned?.some(([i])=>record.primary.includes(i)),refOf(record)+' translation alignment');
    if (record.tier===1 || record.tier===2) {
      assert(record.related.some(i=>{
        const [,form,role]=catalog.lexicon.forms[record.wordForms[i]];
        return form==='IV' && (record.tier===1 ? role==='verb' : role==='participle');
      }));
    }
  }
  const hujurat=islam.find(r=>refOf(r)==='49:17');
  assert.deepEqual(hujurat.primary,[8]);
  assert.deepEqual(hujurat.related,[3]);
  assert.equal(hujurat.aligned.length,2);
  for (const query of ['إِسْلَام','إِسلٰم','Islam']) {
    assert.deepEqual(rankResults([],catalog,query,'Arabic').map(refOf),islam.map(refOf));
  }
  assert.equal(refOf(rankResults([],catalog,'إِسلٰمِهِم','Arabic')[0]),'9:74','Exact surface form first');
  for (const [query,root] of [['ایمان','a-m-n'],['إيمان','a-m-n'],['أيمان','y-m-n'],['Iman','a-m-n'],
       ['مشرک','sh-r-k'],['Mushrik','sh-r-k'],['کافر','k-f-r'],['Kafir','k-f-r'],['یوم','y-w-m']]) {
    const family=rankResults([],catalog,query,'Arabic');
    assert(family[0]?.primary.length,query+' has a primary form');
    assert.deepEqual(new Set(family.map(refOf)),new Set(verses.filter(r=>r.roots.includes(root)).map(refOf)),query+' root coverage');
  }
  for (const gloss of ['fasting','روزه','infidel','polytheist']) {
    assert.equal(rankResults([],catalog,gloss,'Arabic').length,0,'No translation assumptions for '+gloss);
  }
  const phrase=rankResults([],catalog,'"إلى حين"','Arabic').find(r=>refOf(r)==='2:36');
  assert.deepEqual(phrase?.primary,[16,17],'Two tokens share the earlier button in 2:36');
  const query=lang==='fa'?'اسلام':'Islam';
  const combined=(await search(query,'Quran')).ranked;
  assert.deepEqual(combined.map(refOf),islam.map(refOf),'Translation matches do not duplicate Arabic hits');
  assert.deepEqual((await search(query,'Connections')).ranked.map(refOf),islam.filter(r=>connected.has(r.id)).map(refOf));
  const translated=(await search(query,'Translation')).ranked;
  assert.deepEqual(translated.map(refOf),lang==='fa'?['5:3','9:74','61:7']:['61:7']);
  assert(translated.every(r=>r.tier===4 && !r.primary.length && !r.related.length));
  if (lang==='fa') {
    // Equivalent spellings must keep the same displayed order even if Pagefind
    // supplies the hits in a different order. Hold each hit's score constant.
    const {found,ranked}=await search('کافر');
    assert(ranked.length>1,'Expected multiple results for کافر');
    const reordered=rankResults(found.results.toReversed(),catalog,'كافر');
    assert.deepEqual(reordered.map(r=>r.id),ranked.map(r=>r.id),'Stable ranking for Persian and Arabic kaf');
    const mixed=(await search('ولی','Quran')).ranked;
    assert.equal(mixed.find(r=>refOf(r)==='28:45')?.tier,4,'Persian-only ولی appears after the Arabic family');
    assert(mixed.every((r,i)=>!i || r.tier>=mixed[i-1].tier));
    assert(!rankResults([],catalog,'ولی','Arabic').some(r=>refOf(r)==='28:45'));
  }
  assert.deepEqual(referenceResults(imran,catalog,'Translation').map(refOf),['3:103']);
  assert.equal((await search(lang==='fa'?'اسلام':'Islam')).ranked[0].kind,'Quran');
  console.log('Passed',lang,'Arabic form ordering, 8 primary and 119 related verses, translation isolation and word positions.');
  for (const query of ['naskh','abrogation','abrogated',...(lang==='fa'?['نسخ','منسوخ']:[])]) {
    const {ranked} = await search(query);
    const verse = ranked.find(r=>r.kind==='Quran' && r.chapter===2 && r.verseNumber===106);
    assert(verse,query+' finds 2:106');
    assert.equal(verse.bucket,'Quran');
    if (['naskh','abrogation','abrogated'].includes(query)) assert(['concept','root'].includes(verse.reason),'Indirect Quran matches explain their source');
    const study = ranked.findIndex(r=>r.url===`/${lang}/quran-terminology/naskh-in-the-quran/`);
    assert(study>=0,query+' finds the dedicated study');
    assert(ranked.slice(0,study).every(r=>['Quran','Principles','MatchedRoots'].includes(r.bucket)),query+' puts dedicated study before incidental mentions');
    console.log(lang,query,ranked.slice(0,5).map(r=>r.kind+': '+r.title).join(' | '));
  }
  for (const [query,slug] of [['salah','salat-in-the-quran'],['zakah','zakat-and-its-historical-distortion']]) {
    const {ranked} = await search(query);
    assert(ranked.some(r=>r.url===`/${lang}/articles/${slug}/`),'Alias retrieves '+slug);
    assert(ranked.some(r=>r.bucket==='MatchedRoots'),'Recognized word variant promotes the matching root');
    const studies = (await search(query,'Studies')).ranked;
    assert(studies.some(r=>r.url===`/${lang}/articles/${slug}/`),'Inclusive study filter');
    assert(studies.every(r=>['Articles','Terminology'].includes(r.kind)));
  }
  for (const query of ['shaytan','shaitan']) {
    const {ranked}=await search(query);
    assert(ranked.some(r=>r.url===`/${lang}/quran-terminology/satan-and-taghut/`),query+' finds the concept study');
    assert(ranked.some(r=>r.root==='sh-tt-n'&&r.bucket==='MatchedRoots'),query+' recognizes the transliteration');
  }
  // Common names retrieve authored ص و م word boxes even when translations use siyam.
  for (const query of ['روزه','Fasting','fasting','sawm','siyam','صوم','الصیام','الصِّيامُ']) {
    const {ranked} = await search(query,'Quran');
    for (const verse of [183,184,185,187]) {
      assert(ranked.some(r=>r.chapter===2 && r.verseNumber===verse),query+' finds 2:'+verse+' in '+lang);
    }
    assert(ranked.every(r=>r.url.includes('/'+lang+'/')),'Search results preserve selected language');
  }
  for (const query of ['روزه','fasting']) {
    const aliasesOnly=rankResults([],catalog,query,'Quran');
    assert(aliasesOnly.length>0);
    assert(aliasesOnly.every(r=>r.roots.includes('sad-w-m')),'Fasting aliases expand only to verified fasting roots');
    assert.equal(rankResults([],catalog,'"'+query+'"','Quran').length,0,'Quoted searches do not expand fasting aliases');
  }
  const principleQuery=lang==='fa'?'راست‌گویی':'Truthfulness';
  const principles=(await search(principleQuery,'Principles')).ranked;
  assert.equal(principles[0]?.url,`/${lang}/principles/truthfulness/`);
  assert(principles.every(r=>r.kind==='Principles'));
  const principleAlias=(await search(lang==='fa'?'راست گفتن':'speaking truth','Principles')).ranked;
  assert(principleAlias.some(r=>r.url===`/${lang}/principles/truthfulness/`));
  const ordered=(await search(lang==='fa'?'عدالت':'justice')).ranked;
  const groups=resultGroups(ordered,'');
  assert.equal([...groups.keys()][0],'Quran');
  assert.equal([...groups.values()].flat().length,ordered.length);
  for (const [kind,rows] of groups) assert.deepEqual(rows,ordered.filter(r=>r.kind===kind));
  const connections=(await search('fasting','Connections')).ranked;
  assert(connections.length);
  if(lang==='en') assert((await search('fasting')).ranked[0].roots.includes('sad-w-m'));
  assert.deepEqual(connections.map(r=>r.id),(await search('fasting','Quran')).ranked.filter(r=>connected.has(r.id)).map(r=>r.id));
  const independent=(await search('salah','Independent')).ranked;
  assert(independent.some(r=>r.url.endsWith('/salat-in-the-quran/')));
  assert(independent.every(r=>r.kind==='Articles'||r.independent));
  const firstPrinciple=ordered.findIndex(r=>r.kind==='Principles');
  assert(firstPrinciple>=0);
  assert(ordered.slice(0,firstPrinciple).every(r=>r.kind==='Quran'));
  assert(!catalog.records.some(r=>r.url.includes('/contributions/')));
  for (const record of catalog.records) for (const alias of record.aliases) {
    assert(rankResults([],catalog,alias).some(r=>r.id===record.id),'Published catalog alias must retrieve its target: '+alias);
  }
  assert((await search('iman')).ranked.some(r=>r.root==='a-m-n'&&r.bucket==='MatchedRoots'));
  for (const query of ['ننسخ','وَلِيّ']) {
    const rootsOnly = (await search(query,'Roots')).ranked;
    assert(rootsOnly.length && rootsOnly.every(r=>r.kind==='Roots'),'Roots filter returns studies only');
    assert(rootsOnly.some(r=>r.bucket==='MatchedRoots'),'Derivative resolves to a registered root');
  }
  for (const query of ['nansakh','ننسخ','N S KH']) {
    const {ranked} = await search(query);
    assert(ranked.some(r=>r.bucket==='MatchedRoots' && r.root==='n-s-kh'),'Exact root / derivative priority');
    assert(ranked.filter(r=>r.bucket==='MatchedRoots').every(r=>r.root==='n-s-kh'),'Incidental roots do not get priority');
    assert(ranked.some(r=>r.kind==='Quran' && r.verseNumber===106));
  }
  const direct = await search(lang==='en'?'supersede':'ایمان');
  assert.equal(direct.ranked[0].kind,'Quran');
  assert.equal(direct.ranked[0].reason,'');
  assert.equal(rankResults([{id:catalog.records[0].id,score:100,words:[]}],catalog,'an-unmatched-query').length,0,'Metadata-only hits cannot masquerade as content matches');
  assert((await search('naskh','Articles')).ranked.some(r=>r.url.endsWith('/naskh-in-the-quran/')),'Legacy article filter includes concepts');
  const quoted = await engine.search('"abrogation"');
  assert(!rankResults(quoted.results,catalog,'"abrogation"').some(r=>r.kind==='Quran'&&r.verseNumber===106),'Quoted search does not expand aliases');
  for (const query of ['2:106','۲:۱۰۶','2/106','Baqarah 106','البقره ۱۰۶']) {
    const ref = parseReference(query,catalog.surahs);
    assert(ref?.valid,query+' parses');
    assert.equal(referenceResults(ref,catalog)[0]?.verseNumber,106);
  }
  assert.equal(referenceResults(parseReference('2:104–106',catalog.surahs),catalog).length,3);
  assert.equal(parseReference('2:287',catalog.surahs).valid,false);
  // Publication changes as chapters are added; test absence using a sparse catalog.
  const imranStart = parseReference('3:1',catalog.surahs);
  const publishedImranStart = catalog.records.filter(r=>r.kind==='Quran' && r.chapter===3 && r.verseNumber===1);
  assert.deepEqual(referenceResults(imranStart,catalog).map(r=>r.id),publishedImranStart.map(r=>r.id));
  assert.equal(referenceResults(imranStart,{...catalog,records:catalog.records.filter(r=>r.chapter!==3)}).length,0);
  // Stem matches must select a real matching paragraph, not a generic description.
  if (lang==='en') {
    const result = await search('abrogated');
    let checked=0;
    for (const hit of result.found.results) {
      const data=await hit.data(),passages=JSON.parse(data.meta.passages||'[]');
      const located=passages.filter(p=>hit.words.some(n=>n>=p.start&&n<p.end));
      if (!located.length) continue;
      const chosen=selectPassage(passages,'abrogated',data.meta.description,data.meta.original,hit.words);
      assert(located.includes(chosen),'Excerpt follows actual engine match positions');checked++;
    }
    assert(checked>3,'Exercised several real matching passages');
  }
  await engine.destroy();
  console.log('Passed '+lang+' concept aliases, verse/root priority, relevance, filters, references and excerpts.');
}
