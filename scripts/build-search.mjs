import fs from 'node:fs/promises';
import path from 'node:path';
import * as pagefind from 'pagefind';
import {normalize} from '../assets/js/search-utils.mjs';
import {passageLocations,writeCatalog} from './search-catalog.mjs';
const site=path.resolve(process.argv[2]||'_site');
const input=path.join(site,'assets/data/search-records.json');
const records=JSON.parse(await fs.readFile(input,'utf8'));
// Fail closed if a future extraction change leaks independent submissions.
if(records.some(r=>/^\/(?:fa|en)\/contributions(?:\/|$)/.test(r.url)))throw Error('Submitted writings must never enter central search.');
const studies=new Map(JSON.parse(await fs.readFile(path.join(site,'assets/data/collections.json'),'utf8')).studies.map(r=>[r.url,r]));
const vocabulary={en:new Map(),fa:new Map()};

// Keep the notes in the lazy fragment only. Ranges leave the original spacing
// and standalone Quranic signs intact, including between adjacent buttons.
function wordBoxes(record) {
  let cursor=0;
  return record.words.map(word=>{
    const start=record.arabic.indexOf(word.text,cursor);
    if(start<0 || !word.text || !word.box)throw Error('Cannot locate annotated word in '+record.url);
    cursor=start+word.text.length;
    const box=word.box;
    delete word.box; // Keep the existing verses.json export small.
    return [start,cursor,box];
  });
}

const {index,errors}=await pagefind.createIndex();
if(errors.length||!index)throw Error(errors.join('\n'));
try {
  for(const record of records){
    record.passages=passageLocations(record);
    if(studies.has(record.url))record.description=studies.get(record.url).description;
    const normalized=normalize((record.kind==='Quran'?'':record.title+' ')+record.original);
    // Count documents, not repeated occurrences within one very long study.
    for(const token of new Set(normalized.split(' '))){
      if(token.length>=4&&token.length<=24&&/^\p{L}+$/u.test(token)){
        const map=vocabulary[record.lang];map.set(token,(map.get(token)||0)+1);
      }
    }
    const meta={passages:JSON.stringify(record.passages||[]),description:record.description||'',title:record.title,original:record.original,verse:record.verse||'',arabic:record.arabic||'',translation:record.translation||''};
    if(record.kind==='Quran')meta.boxes=JSON.stringify(wordBoxes(record));
    const added=await index.addCustomRecord({url:record.url,content:normalized,language:record.lang,
      meta,filters:{type:[record.kind]}});
    if(added.errors.length)throw Error(added.errors.join('\n'));
  }
  await fs.rm(path.join(site,'pagefind'),{recursive:true,force:true});
  const written=await index.writeFiles({outputPath:path.join(site,'pagefind')});
  if(written.errors.length)throw Error(written.errors.join('\n'));
  for(const [lang,map] of Object.entries(vocabulary))await fs.writeFile(path.join(site,`assets/data/vocabulary-${lang}.json`),JSON.stringify([...map].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,12000)));
  await fs.writeFile(path.join(site,'assets/data/verses.json'),JSON.stringify(records.filter(r=>r.kind==='Quran')));
  await writeCatalog(site,records);
  await fs.unlink(input); // Intermediate index input, not a public download.
  console.log(`Indexed ${records.length} records, including ${records.filter(r=>r.kind==='Quran').length} individual Qur’an passages. Original wording is retained in result excerpts.`);
} finally {await pagefind.close();}
