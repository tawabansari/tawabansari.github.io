// Use the corpus for morphology only. The reader owns all roots, wording and links.
import fs from 'node:fs/promises';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {wordKey,specificKey} from '../assets/js/search-word.mjs';

const file = new URL('./data/quranic-corpus-morphology-0.4.txt.gz',import.meta.url);
const config = async name => JSON.parse(await fs.readFile(new URL('../_data/'+name+'.json',import.meta.url),'utf8'));

// Consonants and long vowels in the corpus's extended Buckwalter notation.
const alphabet = 'ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيٰٱ';
const letters = Object.fromEntries([..."'|>&<}AbptvjHxd*rzs$SDTZEgfqklmnhwYy`{"]
  .map((c,i)=>[c,alphabet[i]]));
function decode(value) {
  return [...value.replace(/SaY`Hib/g,'SaAHib')].map(c=>letters[c] || '').join('');
}
function fromCorpus(value) {
  return wordKey(decode(value));
}

// The reader seats the hamza on ya in these three spellings. Accept only
// the specified corpus token paired with its corresponding reader spelling.
const alternateSpellings = new Map([
  ["musotahozi'uwna",wordKey('مُسْتَهْزِئُونَ')], // 2:14
  ['$ayo_#FA',wordKey('شَيْئًا')],             // 2:48
  ['xaTiy^_#atuhu,',wordKey('خَطِيئَتُهُ')]     // 2:81
]);

function positions(source) {
  const rows = new Map();
  for (const line of source.split(/\r?\n/)) {
    if (!line.startsWith('(')) continue;
    const [location,surface,pos,tags] = line.split('\t');
    const [chapter,verse,n] = location.slice(1,-1).split(':');
    const ref = chapter+':'+verse;
    if (!rows.has(ref)) rows.set(ref,[]);
    const row = rows.get(ref);
    const token = row[n-1] ||= {surface:''};
    token.surface += surface;
    if (!tags.startsWith('STEM|') || (token.stem && !tags.includes('|ROOT:'))) continue;
    token.stem = surface;
    token.lemma = tags.match(/\bLEM:([^|]+)/)?.[1];
    token.form = tags.match(/\(([IVX]+)\)/)?.[1] || (pos==='V'?'I':'');
    token.role = pos === 'V' ? 'verb' : tags.includes('PCPL') ? 'participle' : 'noun';
  }
  return rows;
}

// A few reader buttons split a corpus token or combine two. Keep the actual
// button positions, including the unrooted prefixes, for highlighting.
function align(row,words) {
  if (row.length===words.length) return row;
  const mapped = [];
  let j=0;
  for (let i=0;i<words.length;i++) {
    const here=wordKey(words[i].text), next=wordKey(words[i+1]?.text||'');
    const token=row[j++];
    if (here.includes(' ')) {
      mapped.push(words[i].root ? row[j] : undefined);
      j++;
    } else if (here+next===fromCorpus(token?.surface||'') && next) {
      mapped.push(words[i].root ? {...token,split:here} : undefined,
        words[i+1].root ? {...token,split:next} : undefined);
      i++;
    } else mapped.push(token);
  }
  // Do not propagate an offset through the rest of a verse.
  return j===row.length ? mapped : [];
}

export async function morphology(site) {
  const source=gunzipSync(await fs.readFile(file));
  if (createHash('sha256').update(source).digest('hex')!=='a1d12923815341face765083805d2148ed2d9f5cc3f7d6665219d887675d8c46') throw Error('Unexpected morphology data');
  const noticeEnd=source.indexOf('LOCATION\tFORM\tTAG\tFEATURES');
  await fs.writeFile(path.join(site,'assets/data/morphology-notice.txt'),source.subarray(0,noticeEnd));
  const corpus=positions(source.toString());
  const spellings=await config('search-word-forms');
  const translations=await config('search-word-alignments');
  const forms=[null], keys=Object.create(null), ids=new Map(), stems=new Map();
  const register=(key,id)=>{
    if (!key || key.includes(' ')) return;
    const group=keys[key] ||= [];
    if (!group.includes(id)) group.push(id);
  };
  function annotate(item,record) {
    const ref=item.chapter+':'+item.verseNumber;
    const row=align(corpus.get(ref)||[],record.words);
    const surface=record.words.map(w=>wordKey(w.text));
    item.arabicSearch=surface.join(' ');
    if (surface.some(word=>word.includes(' '))) {
      item.buttonAt=surface.flatMap((word,i)=>word.split(' ').map(()=>i));
    }
    item.wordForms=record.words.map((w,i)=>{
      if (!w.root) return 0;
      const token=row[i], arabic=surface[i];
      // Require an independent spelling check at the mapped position.
      const verified=token?.lemma && (token.split===arabic || alternateSpellings.get(token.surface)===arabic ||
        arabic.split(' ').includes(fromCorpus(token.surface)) || arabic===fromCorpus(token.stem));
      const stem=verified ? token.lemma : arabic;
      const group=w.root+'|'+stem;
      if (!ids.has(group)) {
        ids.set(group,forms.length);
        forms.push([w.root,verified ? token.form : '',verified ? token.role : '']);
      }
      const id=ids.get(group);
      register(arabic,id);
      register(specificKey(w.text),id);
      if (verified) {
        const lemma=fromCorpus(token.lemma);
        // Very short stems can lose a radical in the corpus spelling (e.g.
        // the noun in 30:39). Preserve the reader's complete word instead.
        if (lemma.length>=3 || (arabic.includes(lemma) && !arabic.endsWith('ا'))) register(lemma,id);
        register(specificKey(decode(token.lemma)),id);
        const stemKey=fromCorpus(token.stem);
        if (!stems.has(stemKey)) stems.set(stemKey,new Set());
        stems.get(stemKey).add(id);
      }
      return id;
    });
    // Translation spans must be unique, reviewed, and still present verbatim.
    for (const pair of translations[ref] || []) {
      const word=record.words.findIndex(w=>w.text===pair.word);
      const value=pair[record.lang];
      const start=record.translation.indexOf(value);
      if (word<0 || word!==record.words.findLastIndex(w=>w.text===pair.word) ||
          start<0 || start!==record.translation.lastIndexOf(value)) continue;
      (item.aligned ||= []).push([word,start,start+value.length]);
    }
    item.aligned?.sort((a,b)=>a[1]-b[1]);
  }
  function finish() {
    // A clipped stem can coincide with a different word. Never let a
    // segment of يؤمنون bring the root أ م ن into a search for يوم.
    for (const [key,group] of stems) if (!keys[key]) {
      for (const id of group) register(key,id);
    }
    for (const [term,aliases] of Object.entries(spellings)) {
      const matches=keys[specificKey(term)] || keys[wordKey(term)];
      if (!matches) continue;
      for (const alias of aliases) keys[wordKey(alias)]=[...matches];
    }
    return {forms,keys};
  }
  return {annotate,finish};
}
