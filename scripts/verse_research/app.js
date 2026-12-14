'use strict';
const publicMode=document.documentElement.dataset.researchMode==='public';
const $=id=>document.getElementById(id);
const digits=s=>s.replace(/[۰-۹٠-٩]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.includes(c)?'۰۱۲۳۴۵۶۷۸۹'.indexOf(c):'٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
const norm=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const readerLink=(url,label)=>{const a=el('a',label);a.href=publicMode?url:'https://forqan.co'+url;a.target='_blank';a.rel='noopener noreferrer';return a};
let data,selected='3:13',edgeMap,reviewLimit=40;
function title(id){return fa(data.nodes[id]?.labels.fa||id)}
function choose(id){if(!data.nodes[id]){$('error').textContent='این آیه در نمایه موجود نیست.';return}selected=id;const [s,v]=id.split(':');$('surah').value=s;$('verse').value=fa(v);$('reference').value='';$('error').textContent='';location.hash=id;reviewLimit=40;render()}
function evidenceView(item){const div=el('div',undefined,'evidence');const meta=el('div',undefined,'meta');meta.append(el('span',item.language==='fa'?'فارسی':'English'),el('span',item.kind==='reflection'?'تأویل':'ارجاعات متقابل'),readerLink(item.source_url,'دیدن آیهٔ مبدأ'));const q=el('blockquote',item.context);q.dir=item.language==='fa'?'rtl':'ltr';div.append(meta,q,el('code',item.file+':'+item.line,'source-file'));return div}
function edgeView(edge,dir,evidence){const card=el('article',undefined,'edge'),h=el('h3');card.dataset.edge=edge.id;const other=dir==='incoming'?edge.source:edge.target;const b=el('button',title(other));b.type='button';b.onclick=()=>choose(other);h.append(b);card.append(h,el('div',`مبدأ: ${title(edge.source)} · مقصد: ${title(edge.target)} · ${fa(evidence.length)} شاهد`,'meta'),evidenceView(evidence[0]));if(evidence.length>1){const d=el('details'),s=el('summary',`${fa(evidence.length-1)} شاهد دیگر`);d.append(s);evidence.slice(1).forEach(e=>d.append(evidenceView(e)));card.append(d)}for(const [lang,item] of Object.entries(edge.returns || {})){
  if(!evidence.some(e=>e.language===lang && e.kind==='cross-reference'))continue;
  const d=el('details'),summary=el('summary',lang==='fa'?'ارجاع بازگشتی فارسی':'ارجاع بازگشتی انگلیسی');
  const text=el('p',item.context);text.dir=lang==='fa'?'rtl':'ltr';text.lang=lang;
  d.append(summary,readerLink(item.source_url,'محل ارجاع بازگشتی'),text,el('code',item.file+':'+item.line,'source-file'));
  card.append(d);
 }
 return card}
function render(){
 $('selected').textContent=title(selected);$('reader-links').replaceChildren();for(const [lang,url]of Object.entries(data.nodes[selected].urls))$('reader-links').append(readerLink(url,lang==='fa'?'خواندن آیه · فارسی':'Read verse · English'));
 const language=$('language').value,kind=$('kind').value,query=norm($('search').value.trim());
 for(const dir of ['incoming','outgoing']){const container=$(dir);container.replaceChildren();let count=0;for(const id of data[dir][selected]||[]){const edge=edgeMap.get(id);const evidence=edge.evidence.filter(e=>(!language||e.language===language)&&(!kind||e.kind===kind)&&(!query||norm(e.context).includes(query)));if(evidence.length){container.append(edgeView(edge,dir,evidence));count++}}$(dir+'-count').textContent=`(${fa(count)})`;if(!count)container.append(el('p','با این فیلترها استنادی ثبت نشده است.','empty'))}
 renderReview();
}
const issueNames={unlinked_numeric_reference:'ارجاع عددی بدون پیوند',missing_target:'مقصد یا لنگر نامعتبر',ambiguous_label:'تفاوت یا ابهام در عنوان پیوند',nonverse_or_malformed_target:'پیوند بدون نشانی دقیق آیه'};
function renderReview(){const all=$('review-scope').value==='all';const items=data.review.filter(e=>all||e.source===selected);$('review-count').textContent=`(${fa(items.length)})`;$('review').replaceChildren();for(const item of items.slice(0,reviewLimit)){const d=el('div',undefined,'review-item');d.append(el('strong',`${issueNames[item.kind]||item.kind} · ${title(item.source)} · ${item.language}`),el('p',item.text),el('code',item.file+':'+item.line,'source-file'));if(item.candidate)d.append(el('p','نشانی نیازمند بررسی: '+item.candidate));if(item.href)d.append(el('code',item.href,'source-file'));$('review').append(d)}if(!items.length)$('review').append(el('p','موردی در این دامنه گزارش نشده است.'));$('more-review').hidden=items.length<=reviewLimit}
$('lookup').addEventListener('submit',e=>{e.preventDefault();const direct=digits($('reference').value.trim()).replace(/\s/g,'');const input=direct||`${$('surah').value}:${digits($('verse').value.trim())}`;if(!/^\d{1,3}:\d{1,3}$/.test(input)){$('error').textContent='نشانی را مانند ۳:۱۳ وارد کنید.';return}choose(input.split(':').map(Number).join(':'))});
for(const id of ['language','kind','search'])$(id).addEventListener('input',()=>data&&render());
$('review-scope').onchange=()=>{reviewLimit=40;renderReview()};$('more-review').onclick=()=>{reviewLimit+=40;renderReview()};
$('theme').onclick=()=>{const dark=document.documentElement.classList.toggle('dark');$('theme').textContent=dark?'نمای روشن':'نمای تاریک'};
window.addEventListener('hashchange',()=>{const ref=digits(location.hash.slice(1));if(data?.nodes[ref]&&ref!==selected)choose(ref)});
function applyData(d, initial=false){
 const openEdges=new Set([...document.querySelectorAll('.edge details[open]')].map(e=>e.closest('.edge').dataset.edge));
 const focus=document.activeElement?.id, scroll=window.scrollY;
 data=d;edgeMap=new Map(d.edges.map(e=>[e.id,e]));
 if(initial){for(const c of d.chapters){const o=el('option',`${fa(c.number)}. ${c.faName}`);o.value=c.number;$('surah').append(o)}}
 $('stats').textContent=`${fa(d.stats.edges)} رابطهٔ جهت‌دار · ${fa(d.stats.evidence)} شاهد · ${fa(d.stats.verses)} آیه`;
 $('freshness').textContent=`ساخته‌شده: ${new Date(d.generated_at).toLocaleString('fa-IR')} · تفاوت پوشش دو زبان: ${fa(d.stats.language_differences)} رابطه (نیازمند بررسی، نه الزاماً خطا)`;
 if(initial)choose(d.nodes[digits(location.hash.slice(1))]?digits(location.hash.slice(1)):'3:13');
 else if(d.nodes[selected]){render();for(const e of document.querySelectorAll('.edge')){if(openEdges.has(e.dataset.edge)&&e.querySelector('details'))e.querySelector('details').open=true}if(focus)$(focus)?.focus({preventScroll:true});scrollTo(0,scroll)}
 else choose(Object.keys(d.nodes)[0]);
}
async function readIndex(){const r=await fetch('index.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);return r.json()}
async function poll(){
 try{
  const r=await fetch('status.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);const state=await r.json();
  if(state.fingerprint!==data?.source_fingerprint)applyData(await readIndex(),!data);
  const labels={ready:publicMode?'نمایهٔ منتشرشده به‌روز است؛ نسخه‌های تازه خودکار دریافت می‌شوند.':'به‌روزرسانی خودکار فعال است.',waiting:'تغییرات شناسایی شد؛ در انتظار پایان ذخیره…',updating:'در حال بازسازی نمایه؛ آخرین نسخهٔ سالم نمایش داده می‌شود.',error:'بازسازی کامل نشد؛ آخرین نسخهٔ سالم حفظ شده است.'};
  $('live-status').textContent=labels[state.status]||labels.ready;
  if(state.error)$('live-status').textContent+=' '+state.error;
 }catch{$('live-status').textContent=publicMode?'بررسی نسخهٔ تازه ممکن نشد؛ نسخهٔ فعلی نمایش داده می‌شود و اتصال دوباره بررسی خواهد شد.':'اتصال به ابزار محلی قطع است؛ پس از اجرای دوبارهٔ سرور، صفحه خودکار متصل می‌شود.'}
 finally{setTimeout(poll,publicMode?60000:2500)}
}
readIndex().then(d=>applyData(d,true)).catch(()=>{$('error').textContent=publicMode?'نمایه خوانده نشد؛ اتصال اینترنت را بررسی کنید. دریافت آن خودکار دوباره امتحان می‌شود.':'نمایه خوانده نشد. ابزار را با فرمان python3 scripts/verse-links.py --serve اجرا کنید.'}).finally(poll);
