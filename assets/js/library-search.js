import {normalize,suggest,excerpt,selectPassage,highlightedParts} from './search-utils.mjs';
import {rankResults,parseReference,referenceResults,matchesSection,resultGroups} from './search-ranking.mjs?v=4';
import {renderArabic,renderConnections,verseId} from './search-verse.mjs?v=4';
import {SearchClient} from './search-client.mjs';

const form = document.getElementById('archive-search-form');
if (form) {
  const query = document.getElementById('archive-query'), language = document.getElementById('search-language');
  const type = document.getElementById('search-type'), status = document.getElementById('search-status');
  const results = document.getElementById('search-results'), jump = document.getElementById('search-result-navigation');
  const params = new URLSearchParams(location.search);
  query.value = params.get('q') || '';
  language.value = document.documentElement.lang;
  const selected = params.get('type') === 'Articles' ? 'Studies' : params.get('type');
  type.value = Array.from(type.options).some(option=>option.value===selected) ? selected : '';
  const lang = language.value, fa = lang === 'fa';
  const text = (en,faText) => fa ? faText : en;
  results.dir = jump.dir = fa ? 'rtl' : 'ltr';
  const page = document.querySelector('.library-search-page');
  page.dir = fa ? 'rtl' : 'ltr';
  page.querySelector('.library-eyebrow').textContent = text('THE FORQAN ARCHIVE','آرشیو فرقان');
  page.querySelector('h1').textContent = text('Search Forqan','جستجو در فرقان');
  document.title = text('Search Forqan','جستجو در فرقان');
  page.querySelector('.search-intro').textContent = text('Find a verse, explore its connections, or search the studies.','آیه‌ای بیابید، پیوندهای آن را بررسی کنید یا در پژوهش‌ها جستجو کنید.');
  page.querySelector('label[for="archive-query"]').textContent = text('Search query','عبارت جستجو');
  query.placeholder = text('A verse, word, root, or topic…','آیه، واژه، ریشه یا موضوع…');
  form.querySelector('button[type="submit"]').textContent = text('Search','جستجو');
  page.querySelector('.search-language-label').textContent = text('Language','زبان');
  page.querySelector('.search-section-label').textContent = text('Section','بخش');
  const options = {
    '':['All','همه'], Quran:['Verses & translations','آیات و ترجمه‌ها'],
    Arabic:['Arabic verse text','متن عربی آیات'], Translation:['Verse translations','ترجمهٔ آیات'],
    Principles:['Quranic principles','اصول قرآنی'], Roots:['Root studies','مطالعات ریشه‌ای'],
    Studies:['All studies','همهٔ مطالعات'], Terminology:['Qur’an Terminology','مفاهیم قرآنی'],
    Reflection:['Ta’wil and reflection','تأویل و تأمل'],
    Independent:['Independent studies','پژوهش‌های مستقل'],
    Connections:['Verse connections','پیوندهای آیات'], Guide:['Guides','راهنماها']
  };
  for (const option of type.options) option.textContent = text(...options[option.value]);
  page.querySelectorAll('.search-source [lang]').forEach(span=>{span.hidden=span.lang!==lang;});
  const guidance = page.querySelector(fa ? '.search-guidance[lang="fa"]' : '.search-guidance:not([lang])');
  page.querySelectorAll('.search-guidance').forEach(p => {p.hidden = p !== guidance;});
  const originalHint = guidance.textContent;
  jump.setAttribute('aria-label',text('Search result sections','بخش‌های نتیجه‌های جستجو'));
  const labels = Object.fromEntries(Array.from(type.options,option=>[option.value,option.textContent]));
  labels.Articles = labels.Independent;
  const navLabels = {
    Quran:text('Verses','آیات'), Principles:text('Principles','اصول'), Roots:text('Roots','ریشه‌ها'),
    Terminology:text('Terminology','مفاهیم'), Articles:text('Studies','پژوهش‌ها'), Reflection:text('Ta’wil','تأویل')
  };
  const client = new SearchClient(lang);
  let generation = 0, timer, vocabulary;
  const canonical = value => {
    const url = new URL(value,location.origin);
    if (url.origin !== location.origin) throw Error('Invalid search destination');
    return url;
  };
  function appendHighlighted(element,value,search,wholeWords = false) {
    for (const part of highlightedParts(value || '',search,wholeWords)) {
      if (part.match) {const mark = document.createElement('mark');mark.textContent = part.text;element.append(mark);}
      else element.append(document.createTextNode(part.text));
    }
  }
  function verseText(record,data) {
    const markWord=(element,value,index)=>{
      const primary=record.primary?.includes(index);
      if (!primary && !record.related?.includes(index)) {element.append(value);return;}
      const mark=document.createElement('mark');
      if (!primary && record.primary.length) mark.className='related-word';
      mark.textContent=value;
      element.append(mark);
    };
    const arabic=renderArabic(data,markWord);
    const translation=document.createElement('p');
    translation.className='verse-translation';
    translation.lang=lang;
    // Aligned phrases are reviewed against the exact translation in the build.
    // A reader's contextual gloss alone is not a word-to-translation alignment.
    let cursor=0;
    const value=data.translation || '';
    const literal=record.translationMatch || '';
    for (const [index,start,end] of record.aligned || []) {
      if (!record.primary?.includes(index) && !record.related?.includes(index)) continue;
      appendHighlighted(translation,value.slice(cursor,start),literal,true);
      markWord(translation,value.slice(start,end),index);
      cursor=end;
    }
    appendHighlighted(translation,value.slice(cursor),literal,true);
    return [arabic,translation];
  }
  function card(record,fragment,raw,verses,expanded = false) {
    const data = fragment.meta;
    let passages;
    try {passages = JSON.parse(data.passages || '[]');} catch {passages = [];}
    const locations = record.hit?.words || [];
    const chosen = selectPassage(passages,raw,data.description,data.original,locations);
    // Use words actually matched by Pagefind, including English word families.
    const indexedWords = (fragment.content || '').split(/\s+/);
    const matchedTerms = [...new Set(locations.map(n=>indexedWords[n]).filter(Boolean))];
    const displayQuery = matchedTerms.length ? matchedTerms.join(' ') : raw;
    const url = canonical(record.url);
    if (record.kind !== 'Quran' && chosen.anchor && raw) url.hash = chosen.anchor;
    if (raw) url.searchParams.set('highlight',raw);
    if (record.kind === 'Reflection') url.searchParams.set('in','reflection');
    const article = document.createElement('article');article.className = 'search-result';
    article.dataset.kind = record.kind;article.dataset.match = record.reason || 'text';
    if (type.value === 'Studies' || type.value === 'Independent' && record.kind === 'Terminology') {
      const meta = document.createElement('small');meta.textContent = labels[record.kind];
      article.append(meta);
    }
    const heading = document.createElement('h3'), link = document.createElement('a');
    link.href = url.pathname+url.search+url.hash;link.textContent = record.title;heading.append(link);article.append(heading);
    if (record.kind === 'Quran') {
      article.append(...verseText(record,data));
    } else if (chosen.text) {
      const p = document.createElement('p');
      appendHighlighted(p,excerpt(chosen.text,displayQuery,280),displayQuery);
      article.append(p);
    }
    if (record.reason && !(record.kind==='Quran' && record.reason==='root')) {
      const note = document.createElement('small');note.className = 'result-section';
      note.textContent = record.reason === 'root'
        ? text('Matched the root or one of its word forms','تطبیق با ریشه یا یکی از صورت‌های واژه')
        : text(record.kind === 'Quran' ? 'Linked to this concept in the verse annotations' : 'Matched a concept name or alternative term',record.kind === 'Quran' ? 'پیوند با این مفهوم در نشانه‌گذاری آیه' : 'تطبیق با نام مفهوم یا نام دیگر آن');
      article.append(note);
    }
    if (record.kind === 'Quran') article.append(renderConnections(record,verses,lang,expanded));
    return article;
  }
  function failure(token) {
    if (token !== generation) return;
    results.replaceChildren();jump.replaceChildren();
    status.textContent = text('Search could not finish loading. Please retry.','بارگذاری جستجو کامل نشد. دوباره تلاش کنید.');
    const retry = document.createElement('button');retry.type = 'button';retry.className = 'library-more';retry.textContent = text('Retry search','تلاش دوباره');
    retry.addEventListener('click',run);results.append(retry);
  }
  const tierLabels = [
    text('The word itself','خود واژه'), text('Related verbs','فعل‌های نزدیک'),
    text('Closely related forms','مشتق‌های نزدیک'), text('Other words from this root','سایر هم‌ریشه‌ها'),
    text('Translation only','فقط در ترجمه'), text('Concept links','پیوندهای مفهومی')
  ];
  function verseFilters(section,items,select) {
    if (items[0].tier===undefined) return;
    const groups=[
      ['word',tierLabels[0],items.filter(r=>r.tier===0)],
      ['related',text('Same root','سایر هم‌ریشه‌ها'),items.filter(r=>r.tier>=1 && r.tier<=3)],
      ['translation',tierLabels[4],items.filter(r=>r.tier===4)],
      ['concept',tierLabels[5],items.filter(r=>r.tier===5)]
    ].filter(([, , rows])=>rows.length);
    if (groups.length<2) return;
    const bar=document.createElement('div');
    bar.className='verse-filters';
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label',text('Filter verse matches','پالایش نتایج آیات'));
    groups.unshift(['all',text('All','همه'),items]);
    for (const [name,label,rows] of groups) {
      const button=document.createElement('button');
      button.type='button';
      button.dataset.filter=name;
      button.textContent=name==='all' ? label : label+' '+rows.length.toLocaleString(lang);
      button.setAttribute('aria-pressed',String(name==='all'));
      button.addEventListener('click',()=>{
        if (button.getAttribute('aria-pressed')==='true') return;
        for (const child of bar.children) child.setAttribute('aria-pressed',String(child===button));
        select(rows);
      });
      bar.append(button);
    }
    section.append(bar);
  }
  function resultList(section,items,initial,cached,raw,verses,expanded,token) {
    const list=document.createElement('div');
    const more=document.createElement('button');
    more.type='button';
    more.className='library-more';
    more.textContent=text('More results in this section','نتیجه‌های بیشتر در این بخش');
    let visible=items, cursor=0, revision=0;
    async function show(count) {
      const current=++revision;
      more.disabled=true;
      list.setAttribute('aria-busy','true');
      try {
        const next=visible.slice(cursor,cursor+count);
        const missing=next.filter(r=>!cached.has(r.id));
        if (missing.length) {
          const records=await client.records(missing.map(r=>r.id));
          if (token!==generation || current!==revision) return;
          for (const record of records) cached.set(record.id,record);
        }
        for (const record of next) {
          const tier=record.tier;
          if (tier!==undefined && tier!==visible[cursor-1]?.tier &&
              (cursor>0 || (tier>=1 && tier<=3) || tier===5 || (tier===4 && type.value!=='Translation'))) {
            const label=document.createElement('p');
            label.className='verse-match-group';
            label.textContent=tierLabels[tier];
            list.append(label);
          }
          list.append(card(record,cached.get(record.id),raw,verses,expanded));
          cursor++;
        }
        more.hidden=cursor>=visible.length;
      } catch {
        if (token===generation && current===revision) {client.reset();failure(token);}
      } finally {
        if (current===revision) {more.disabled=false;list.removeAttribute('aria-busy');}
      }
    }
    more.addEventListener('click',()=>show(10));
    verseFilters(section,items,rows=>{
      visible=rows;cursor=0;
      list.replaceChildren();
      show(initial);
    });
    section.append(list,more);
    show(initial);
  }
  async function render(records,raw,token) {
    const groups = resultGroups(records,type.value);
    const verses = new Map(client.catalog.records.filter(r=>r.kind==='Quran').map(r=>[verseId(r),r]));
    const initial = groups.size === 1 ? 5 : 3;
    // Fetch first-screen excerpts together, before exposing an incomplete list.
    const first = [...groups.values()].flatMap(items=>items.slice(0,initial));
    const fragments = await client.records(first.map(r=>r.id));
    if (token !== generation) return;
    const cached = new Map(fragments.map(r=>[r.id,r]));
    for (const [bucket,items] of groups) {
      const section = document.createElement('section');section.className = 'search-result-group';section.id = 'results-'+bucket;
      const category = ['Arabic','Translation'].includes(type.value) ? type.value : bucket;
      const heading = document.createElement('h2');heading.textContent = labels[category]+' ('+items.length.toLocaleString(lang)+')';
      section.append(heading);
      if (groups.size > 1) {
        const nav = document.createElement('a');nav.href = '#'+section.id;
        nav.textContent = (navLabels[bucket] || labels[bucket])+' · '+items.length.toLocaleString(lang);
        nav.title = labels[bucket];jump.append(nav);
      }
      const expanded = type.value === 'Connections' && records.length === 1;
      resultList(section,items,initial,cached,raw,verses,expanded,token);
      results.append(section);
    }
    // A connected verse is a subset of the same matches, never a duplicate hit.
    const connected = records.filter(r=>matchesSection(r,'Connections')).length;
    if (connected && (!type.value || type.value === 'Quran') && records.length > 1) {
      filterButton('Connections',labels.Connections+' · '+connected.toLocaleString(lang));
    }
  }
  function filterButton(section,label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click',()=>{
      type.value = section;
      type.dispatchEvent(new Event('change'));
      type.focus({preventScroll:true});
    });
    jump.append(button);
  }
  async function correction(raw,token) {
    if (['Roots','Arabic'].includes(type.value)) return;
    vocabulary ||= client.json('/assets/data/vocabulary-'+lang+'.json').catch(error=>{vocabulary=null;throw error;});
    const proposed = suggest(raw,await vocabulary);
    if (!proposed || token !== generation) return;
    const hits = await client.search(proposed);
    if (token !== generation || !rankResults(hits,client.catalog,proposed,type.value).length) return;
    const box = document.createElement('p');box.className = 'search-suggestion';box.append(document.createTextNode(text('Did you mean ','آیا منظورتان این بود؟ ')));
    const button = document.createElement('button');button.type = 'button';button.textContent = proposed;
    button.addEventListener('click',()=>{query.value=proposed;run();query.focus();});box.append(button);results.append(box);
  }
  function searchURL(targetLang) {
    const url = new URL('/search/',location.origin);
    const raw = query.value.trim();
    if (raw) url.searchParams.set('q',raw);
    url.searchParams.set('lang',targetLang);
    if (type.value) url.searchParams.set('type',type.value);
    return url.pathname+url.search;
  }
  async function run() {
    const token = ++generation, raw = query.value.trim();
    results.replaceChildren();jump.replaceChildren();
    page.classList.toggle('has-query',!!normalize(raw));
    guidance.hidden = !!raw && !['','Quran','Connections','Arabic'].includes(type.value);
    guidance.textContent = type.value === 'Connections'
      ? text('Expand a result to see the verses linked in Forqan’s notes.',
        'برای دیدن پیوندهای هر آیه با آیات دیگر در یادداشت‌های فرقان، بخش ارجاع‌ها را باز کنید.')
      : raw ? text('Select an Arabic word to see its meaning and root study.',
        'واژهٔ عربی را برای دیدن معنا و پژوهش ریشهٔ آن انتخاب کنید.') : originalHint;
    history.replaceState(null,'',searchURL(lang));
    for (const link of document.querySelectorAll('.language-switcher [data-language]')) {
      link.href = searchURL(link.dataset.language);
      link.removeAttribute('title');
    }
    if (!normalize(raw)) {status.textContent=text('Enter a word, topic, or verse reference. Try 2:106 or naskh.','یک واژه، موضوع یا شماره آیه وارد کنید؛ مثلاً ۲:۱۰۶ یا نسخ.');return;}
    status.textContent = text('Searching…','در حال جستجو…');
    try {
      const exact = /^\s*".+"\s*$/.test(raw);
      const hits = await client.search(type.value === 'Arabic' ? null : exact ? '"'+normalize(raw)+'"' : normalize(raw));
      if (token !== generation) return;
      const reference = ['', 'Arabic', 'Translation', 'Quran', 'Roots', 'Reflection', 'Connections'].includes(type.value) && parseReference(raw,client.catalog.surahs);
      const records = reference ? referenceResults(reference,client.catalog,type.value) : rankResults(hits,client.catalog,raw,type.value);
      if (type.value) filterButton('',text('All sections','همهٔ بخش‌ها'));
      if (reference) {
        status.textContent = !reference.valid ? text('That verse reference is not valid.','این شمارهٔ آیه معتبر نیست.')
          : !records.length && type.value === 'Connections' ? text('No verse connections recorded for this selection.','برای این انتخاب هنوز پیوندی میان آیات ثبت نشده است.')
          : ['Roots','Reflection'].includes(type.value) ? text(`${records.length} results for this reference.`,`${records.length.toLocaleString('fa')} نتیجه برای این ارجاع.`)
          : !records.length ? text('These verses are not yet published in the archive.','این آیات هنوز در مجموعه منتشر نشده‌اند.')
          : text(`${records.length} published verse${records.length===1?'':'s'} found.`,`${records.length.toLocaleString('fa')} آیهٔ منتشرشده پیدا شد.`);
      } else status.textContent = records.length ? text(`${records.length} results in published content.`,`${records.length.toLocaleString('fa')} نتیجه در مطالب منتشرشده.`)
        : text('No results. Try another term or the other language.','نتیجه‌ای پیدا نشد. واژه‌ای دیگر یا زبان دیگر را امتحان کنید.');
      if (records.length) await render(records,reference?'':raw,token);
      else if (!reference && !exact) await correction(raw,token);
    } catch {failure(token);}
  }
  form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(timer);run();});
  query.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(run,350);});
  type.addEventListener('change',()=>{clearTimeout(timer);run();});
  language.addEventListener('change',()=>{
    try {localStorage.setItem('forqan-language',language.value);} catch {}
    location.assign(searchURL(language.value));
  });
  run();
}
