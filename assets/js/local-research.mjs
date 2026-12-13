// Public shortcut; loopback previews retain the live local research tool.
// Never send a visitor on the public website to their own localhost.
{
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const fa = document.documentElement.lang.startsWith('fa') || location.pathname.includes('/fa/');
  const link = document.createElement('a');
  link.className = 'local-research-shortcut';
  link.textContent = fa ? 'پژوهش آیات ↗' : 'Verse research ↗';
  link.title = local
    ? (fa ? 'ابزار محلی؛ اجرا با python3 scripts/verse-links.py --serve' : 'Local tool: python3 scripts/verse-links.py --serve')
    : (fa ? 'پیوندهای ثبت‌شده میان آیات' : 'Recorded verse-to-verse citations');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  function update() {
    const chapter = location.pathname.match(/\/quran-reflection\/(?:fa|en)\/(\d{3})-/);
    const verse = location.hash.match(/^#ayah-(\d+)$/);
    link.href = (local ? 'http://127.0.0.1:4072/' : '/research/verse-links/') + (chapter && verse ? `#${Number(chapter[1])}:${Number(verse[1])}` : '');
  }
  update();
  window.addEventListener('hashchange', update);
  document.body.append(link);
}
