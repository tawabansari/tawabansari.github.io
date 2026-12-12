// A local preview shortcut only. Never probe a visitor's localhost from the live site.
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  const fa = document.documentElement.lang.startsWith('fa') || location.pathname.includes('/fa/');
  const link = document.createElement('a');
  link.className = 'local-research-shortcut';
  link.textContent = fa ? 'پژوهش آیات ↗' : 'Verse research ↗';
  link.title = fa ? 'ابزار محلی؛ اجرا با python3 scripts/verse-links.py --serve' : 'Local tool: python3 scripts/verse-links.py --serve';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  function update() {
    const chapter = location.pathname.match(/\/quran-reflection\/(?:fa|en)\/(\d{3})-/);
    const verse = location.hash.match(/^#ayah-(\d+)$/);
    link.href = 'http://127.0.0.1:4072/' + (chapter && verse ? `#${Number(chapter[1])}:${Number(verse[1])}` : '');
  }
  update();
  window.addEventListener('hashchange', update);
  document.body.append(link);
}
