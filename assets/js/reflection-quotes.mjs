// Enhance explicitly marked Quran quotations and their adjacent translations.
// Ordinary reflection paragraphs and the authored source remain unchanged.
const arabicSelector = 'p.arabic-text,p.arabic,p.arabic-quote,p.quran-quote,p.quran-text,p.ayah-arabic,p.verse-arabic,blockquote.arabic-quote';

function isReference(element) {
  if (!element?.matches('p')) return false;
  if (element.matches('.verse-ref,.verse-reference,.principle-verse-reference')) return true;
  const link = element.querySelector('a[href*="/quran-reflection/"][href*="#ayah-"]');
  return !!link && element.textContent.trim() === link.textContent.trim();
}

export function formatReflectionTables(root = document) {
  root.querySelectorAll('details[data-type="reflection"] table').forEach(table => {
    if (table.closest('.reflection-table-scroll')) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'reflection-table-scroll';
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', document.documentElement.lang?.startsWith('fa') ? 'جدول مقایسه؛ قابل پیمایش افقی' : 'Comparison table; scroll horizontally');
    table.before(wrapper);
    wrapper.append(table);
    if (table.rows[0]?.cells.length === 3) table.classList.add('reflection-comparison-table');
    table.querySelectorAll('td').forEach(cell => {
      const nodes = [...cell.childNodes];
      const start = nodes.findIndex(n => n.nodeType === 1 && n.matches('a[href*="/quran-reflection/"]'));
      if (start < 0) return;
      // Only separate a trailing citation list, not references within prose.
      if (!nodes.slice(start).every(n => n.nodeType === 1
        ? n.matches('a[href*="/quran-reflection/"]')
        : /^[\s،,;؛و]*$/.test(n.textContent) || /^\s*and\s*$/.test(n.textContent))) return;
      const refs = document.createElement('span');
      refs.className = 'reflection-table-references';
      if (nodes[start - 1]?.nodeType === 3) nodes[start - 1].textContent = nodes[start - 1].textContent.replace(/\s*—\s*$/, '');
      refs.append(...nodes.slice(start));
      cell.append(refs);
    });
  });
}

export function formatReflectionQuotes(root = document) {
  formatReflectionTables(root);
  root.querySelectorAll(arabicSelector).forEach(arabic => {
    if (arabic.dataset.quoteFormatted) return;
    if (arabic.closest('[data-quote-formatted]') && !arabic.closest('.shared-verse')) return;
    // Main reader verses have their own controls and layout.
    if (arabic.closest('.ayah-block') && !arabic.closest('details[data-type="reflection"]')) return;
    // Surah/article openings keep their original basmala typography. They are
    // outside .ayah-block, so the reader-verse guard above does not cover them.
    const plainArabic = arabic.textContent.normalize('NFD')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/ٱ/g, 'ا').replace(/\s+/g, ' ').trim();
    if (plainArabic === 'بسم الله الرحمن الرحيم'
        && !arabic.closest('details[data-type="reflection"],.shared-verse,.principle-verse')) return;
    const next = arabic.nextElementSibling;
    let reference, translation;
    if (isReference(next)) {
      reference = next;
      translation = next.nextElementSibling;
    } else if (next?.matches('p') && !next.matches(arabicSelector) && isReference(next.nextElementSibling)) {
      translation = next;
      reference = next.nextElementSibling;
    } else if (next?.matches('p.translation,p.farsi-verse,p.english-verse')) {
      translation = next;
    }
    if (!translation?.matches('p') || translation.matches(arabicSelector) || isReference(translation)) return;
    const language = translation.closest('[lang]:not([lang="ar"])')?.lang || document.documentElement.lang;
    const text = document.createElement('span');
    text.className = 'reflection-quote-text';
    const wording = translation.textContent.trim();
    // Do not double-wrap authored quotation marks or alter the source wording.
    if (!/^(?:«[\s\S]*»|“[\s\S]*”|"[\s\S]*")$/.test(wording)) {
      text.classList.add('with-quotation-marks');
    }
    text.lang = language?.startsWith('fa') ? 'fa' : 'en';
    text.append(...translation.childNodes);
    translation.append(text);
    if (reference) {
      const citation = document.createElement('span');
      citation.className = 'reflection-quote-citation';
      if (reference.querySelectorAll('a').length <= 1) citation.classList.add('single-citation');
      citation.dir = language?.startsWith('fa') ? 'rtl' : 'ltr';
      citation.append(...reference.childNodes);
      translation.append(document.createTextNode(' '), citation);
      reference.remove();
    }
    arabic.dataset.quoteFormatted = 'true';
    arabic.classList.add('reflection-quote-arabic');
    translation.classList.add('reflection-quote-translation');
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => formatReflectionQuotes(), { once: true });
} else {
  formatReflectionQuotes();
}
