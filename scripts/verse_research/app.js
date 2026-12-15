'use strict';
const publicMode = document.documentElement.dataset.researchMode === 'public';
const $ = id => document.getElementById(id);
// The interface follows the reader. The evidence filter remains independent.
const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fa';
const english = lang === 'en';
const t = (en, fa) => english ? en : fa;
const number = n => english ? String(n) : String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const digits = s => s.replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const norm = s => s.normalize('NFKC').replace(/[\u064b-\u065f\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
const languages = {fa: t('Persian', 'فارسی'), en: t('English', 'انگلیسی')};
const kinds = {reflection: t('Reflection', 'تأویل'), 'cross-reference': t('Cross-references', 'ارجاعات متقابل')};
const issueNames = {
  unlinked_numeric_reference: t('Unlinked verse number', 'ارجاع عددی بدون پیوند'),
  missing_target: t('Invalid destination or anchor', 'مقصد یا لنگر نامعتبر'),
  ambiguous_label: t('Ambiguous or mismatched link text', 'تفاوت یا ابهام در عنوان پیوند'),
  nonverse_or_malformed_target: t('Link without an exact verse reference', 'پیوند بدون نشانی دقیق آیه')
};

if (english) {
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  for (const node of document.querySelectorAll('[data-en]')) node.textContent = node.dataset.en;
  for (const node of document.querySelectorAll('[data-en-label]')) node.setAttribute('aria-label', node.dataset.enLabel);
  for (const node of document.querySelectorAll('[data-en-placeholder]')) node.placeholder = node.dataset.enPlaceholder;
}
if (publicMode) {
  $('home').hidden = false;
  $('home').querySelector('a').href = '/' + lang + '/';
  $('eyebrow').textContent = t('Forqan · Verse research', 'فرقان · پژوهش آیه‌به‌آیه');
  $('publication').textContent = t('Forqan rebuilds this index with every successful publication. This page loads updates automatically.',
    'این نمایه با هر انتشار موفق سایت از ارجاع‌های آیات بازسازی می‌شود. صفحهٔ باز نیز نسخهٔ جدید را خودکار دریافت می‌کند.');
  $('live-status').textContent = t('Checking for updates…', 'در حال بررسی آخرین نسخهٔ منتشرشده…');
} else {
  $('eyebrow').textContent = t('Forqan · Local research', 'فرقان · میز پژوهش محلی');
  $('publication').textContent = t('This local index updates automatically when verse files change while the local server is running.',
    'نسخهٔ محلی و مستقل از سایت عمومی. تا وقتی سرور محلی اجراست، تغییر فایل‌های آیات به‌طور خودکار وارد نمایه می‌شود.');
  $('live-status').textContent = t('Checking the local connection…', 'در حال بررسی اتصال زنده…');
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function readerLink(url, label) {
  const a = el('a', label);
  a.href = publicMode ? url : 'https://forqan.co' + url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function excerpt(tag, text, language) {
  const node = el(tag, text);
  node.lang = language;
  node.dir = language === 'fa' ? 'rtl' : 'ltr';
  return node;
}

let data, selected = '3:13', edgeMap, reviewLimit = 40;
function title(id) {
  return number(data.nodes[id]?.labels[lang] || id);
}
function choose(id) {
  if (!data.nodes[id]) {
    $('error').textContent = t('This verse is unavailable in the index.', 'این آیه در نمایه موجود نیست.');
    return;
  }
  selected = id;
  const [s, v] = id.split(':');
  $('surah').value = s;
  $('verse').value = number(v);
  $('reference').value = '';
  $('error').textContent = '';
  location.hash = id;
  reviewLimit = 40;
  render();
}
function evidenceView(item) {
  const div = el('div', undefined, 'evidence');
  const meta = el('div', undefined, 'meta');
  meta.append(el('span', languages[item.language]), el('span', kinds[item.kind]),
    readerLink(item.source_url, t('View source verse', 'دیدن آیهٔ مبدأ')));
  div.append(meta, excerpt('blockquote', item.context, item.language), el('code', item.file + ':' + item.line, 'source-file'));
  return div;
}
function edgeView(edge, dir, evidence) {
  const card = el('article', undefined, 'edge'), h = el('h3');
  card.dataset.edge = edge.id;
  const other = dir === 'incoming' ? edge.source : edge.target;
  const b = el('button', title(other));
  b.type = 'button';
  b.onclick = () => choose(other);
  h.append(b);
  const source = title(edge.source), target = title(edge.target), count = number(evidence.length);
  const description = t(`From ${source} to ${target} · ${count} citation${evidence.length === 1 ? '' : 's'}`,
    `مبدأ: ${source} · مقصد: ${target} · ${count} شاهد`);
  card.append(h, el('div', description, 'meta'), evidenceView(evidence[0]));
  if (evidence.length > 1) {
    const more = number(evidence.length - 1);
    const details = el('details');
    details.append(el('summary', t(`Show ${more} more`, `${more} شاهد دیگر`)));
    evidence.slice(1).forEach(e => details.append(evidenceView(e)));
    card.append(details);
  }
  for (const [language, item] of Object.entries(edge.returns || {})) {
    if (!evidence.some(e => e.language === language && e.kind === 'cross-reference')) continue;
    const details = el('details');
    const label = t('Return link · ' + languages[language], 'ارجاع بازگشتی ' + languages[language]);
    details.append(el('summary', label), readerLink(item.source_url, t('View return link', 'محل ارجاع بازگشتی')),
      excerpt('p', item.context, language), el('code', item.file + ':' + item.line, 'source-file'));
    card.append(details);
  }
  return card;
}
function render() {
  $('selected').textContent = title(selected);
  $('reader-links').replaceChildren();
  for (const [language, url] of Object.entries(data.nodes[selected].urls)) {
    $('reader-links').append(readerLink(url, t('Read verse · ', 'خواندن آیه · ') + languages[language]));
  }
  const language = $('language').value, kind = $('kind').value, query = norm($('search').value.trim());
  for (const dir of ['incoming', 'outgoing']) {
    const container = $(dir);
    container.replaceChildren();
    let count = 0;
    for (const id of data[dir][selected] || []) {
      const edge = edgeMap.get(id);
      const evidence = edge.evidence.filter(e => (!language || e.language === language)
        && (!kind || e.kind === kind) && (!query || norm(e.context).includes(query)));
      if (!evidence.length) continue;
      // Show the reader's language first without dropping or changing source records.
      evidence.sort((a, b) => Number(b.language === lang) - Number(a.language === lang));
      container.append(edgeView(edge, dir, evidence));
      count++;
    }
    $(dir + '-count').textContent = '(' + number(count) + ')';
    if (!count) container.append(el('p', t('No citations match these filters.', 'با این فیلترها استنادی ثبت نشده است.'), 'empty'));
  }
  renderReview();
}
function renderReview() {
  const all = $('review-scope').value === 'all';
  const items = data.review.filter(e => all || e.source === selected);
  $('review-count').textContent = '(' + number(items.length) + ')';
  $('review').replaceChildren();
  for (const item of items.slice(0, reviewLimit)) {
    const d = el('div', undefined, 'review-item');
    d.append(el('strong', [issueNames[item.kind] || item.kind, title(item.source), languages[item.language]].join(' · ')),
      excerpt('p', item.text, item.language), el('code', item.file + ':' + item.line, 'source-file'));
    if (item.candidate) d.append(el('p', t('Check reference ', 'نشانی نیازمند بررسی: ') + number(item.candidate)));
    if (item.href) d.append(el('code', item.href, 'source-file'));
    $('review').append(d);
  }
  if (!items.length) $('review').append(el('p', t('No items to review in this scope.', 'موردی در این دامنه گزارش نشده است.')));
  $('more-review').hidden = items.length <= reviewLimit;
}
$('lookup').addEventListener('submit', e => {
  e.preventDefault();
  if (!data) return;
  const direct = digits($('reference').value.trim()).replace(/\s/g, '');
  const input = direct || $('surah').value + ':' + digits($('verse').value.trim());
  if (!/^\d{1,3}:\d{1,3}$/.test(input)) {
    $('error').textContent = t('Enter a reference such as 3:13.', 'نشانی را مانند ۳:۱۳ وارد کنید.');
    return;
  }
  choose(input.split(':').map(Number).join(':'));
});
for (const id of ['language', 'kind', 'search']) $(id).addEventListener('input', () => data && render());
$('review-scope').onchange = () => { reviewLimit = 40; if (data) renderReview(); };
$('more-review').onclick = () => { reviewLimit += 40; renderReview(); };
$('theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  $('theme').textContent = dark ? t('Light mode', 'نمای روشن') : t('Dark mode', 'نمای تاریک');
};
window.addEventListener('hashchange', () => {
  const ref = digits(location.hash.slice(1));
  if (data?.nodes[ref] && ref !== selected) choose(ref);
});

function applyData(d, initial = false) {
  const openEdges = new Set([...document.querySelectorAll('.edge details[open]')].map(e => e.closest('.edge').dataset.edge));
  const focus = document.activeElement?.id, scroll = window.scrollY;
  data = d;
  edgeMap = new Map(d.edges.map(e => [e.id, e]));
  if (initial) {
    for (const c of d.chapters) {
      const o = el('option', number(c.number) + '. ' + c[lang + 'Name']);
      o.value = c.number;
      $('surah').append(o);
    }
  }
  const stats = d.stats;
  $('stats').textContent = t(`${stats.edges} directed links · ${stats.evidence} citations · ${stats.verses} verses`,
    `${number(stats.edges)} رابطهٔ جهت‌دار · ${number(stats.evidence)} شاهد · ${number(stats.verses)} آیه`);
  const time = new Date(d.generated_at).toLocaleString(t('en', 'fa-IR'));
  $('freshness').textContent = t(`Built ${time} · ${stats.language_differences} links appear in only one language. These may need review.`,
    `ساخته‌شده: ${time} · تفاوت پوشش دو زبان: ${number(stats.language_differences)} رابطه (نیازمند بررسی، نه الزاماً خطا)`);
  if (initial) {
    const ref = digits(location.hash.slice(1));
    choose(d.nodes[ref] ? ref : '3:13');
  } else if (d.nodes[selected]) {
    render();
    for (const e of document.querySelectorAll('.edge')) {
      if (openEdges.has(e.dataset.edge) && e.querySelector('details')) e.querySelector('details').open = true;
    }
    if (focus) $(focus)?.focus({preventScroll: true});
    scrollTo(0, scroll);
  } else choose(Object.keys(d.nodes)[0]);
}
async function readIndex() {
  const r = await fetch('index.json', {cache: 'no-store'});
  if (!r.ok) throw Error(r.status);
  return r.json();
}
const labels = {
  ready: publicMode ? t('The published index is up to date. Updates load automatically.', 'نمایهٔ منتشرشده به‌روز است و نسخه‌های تازه خودکار دریافت می‌شوند.')
    : t('Automatic updates are active.', 'به‌روزرسانی خودکار فعال است.'),
  waiting: t('Changes detected. Waiting for the save to finish…', 'تغییرات شناسایی شد. در انتظار پایان ذخیره…'),
  updating: t('Updating the index. The last complete version is still available.', 'در حال بازسازی نمایه. آخرین نسخهٔ سالم نمایش داده می‌شود.'),
  error: t('Update failed. The last complete version is still available.', 'بازسازی کامل نشد. آخرین نسخهٔ سالم حفظ شده است.')
};
async function poll() {
  try {
    const r = await fetch('status.json', {cache: 'no-store'});
    if (!r.ok) throw Error(r.status);
    const state = await r.json();
    if (state.fingerprint !== data?.source_fingerprint) applyData(await readIndex(), !data);
    $('live-status').textContent = labels[state.status] || labels.ready;
    if (state.error) $('live-status').textContent += ' ' + state.error;
  } catch {
    $('live-status').textContent = publicMode
      ? t('Unable to check for updates. Retrying automatically.', 'بررسی نسخهٔ تازه ممکن نشد. اتصال دوباره بررسی خواهد شد.')
      : t('Local tool disconnected. This page will reconnect automatically.', 'اتصال به ابزار محلی قطع است. پس از اجرای دوبارهٔ سرور، صفحه خودکار متصل می‌شود.');
  } finally {
    setTimeout(poll, publicMode ? 60000 : 2500);
  }
}
readIndex().then(d => applyData(d, true)).catch(() => {
  $('error').textContent = publicMode
    ? t('Unable to load the index. Check your connection. Retrying automatically.', 'نمایه خوانده نشد. اتصال اینترنت را بررسی کنید. دریافت آن خودکار دوباره امتحان می‌شود.')
    : t('Unable to load the index. Run python3 scripts/verse-links.py --serve', 'نمایه خوانده نشد. ابزار را با فرمان python3 scripts/verse-links.py --serve اجرا کنید.');
}).finally(poll);
