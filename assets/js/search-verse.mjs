// Buttons use ranges in the original verse. Standalone pause marks and spaces
// stay outside the buttons, and highlighting never changes their contents.
export function renderArabic(data, appendText) {
  const line = document.createElement('p');
  line.className = 'verse-arabic';
  line.lang = 'ar';
  line.dir = 'rtl';
  const arabic = data.arabic || '';
  let cursor = 0;
  for (const [index,[start,end,box]] of JSON.parse(data.boxes || '[]').entries()) {
    if (start > cursor) appendText(line,arabic.slice(cursor,start));
    const word = document.createElement('button');
    word.type = 'button';
    word.className = 'word-link';
    for (const [field,value] of Object.entries(box)) {
      if (field === 'learn-more' || field === 'concept-url') {
        try { if (!['http:','https:'].includes(new URL(value,location.origin).protocol)) continue; }
        catch { continue; }
      }
      word.setAttribute('data-'+field,value);
    }
    appendText(word,arabic.slice(start,end),index);
    line.append(word);
    cursor = end;
  }
  if (cursor < arabic.length) appendText(line,arabic.slice(cursor));
  return line;
}

export const verseId = record => record.chapter+':'+record.verseNumber;

export function renderConnections(record, verses, lang, expanded) {
  const fa = lang === 'fa';
  const {incoming = [], outgoing = []} = record;
  const row = document.createElement('div');
  row.className = 'verse-connections';
  const tool = document.createElement('a');
  tool.className = 'verse-research-link';
  tool.href = '/research/verse-links/?lang='+lang+'#'+verseId(record);
  tool.target = '_blank';
  tool.rel = 'noopener';
  tool.textContent = fa ? 'پژوهش آیات ↗' : 'Verse research ↗';
  if (!incoming.length && !outgoing.length) {
    const empty = document.createElement('span');
    empty.textContent = fa ? 'هنوز پیوندی ثبت نشده است' : 'No recorded connections';
    row.append(empty,tool);
    return row;
  }
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = fa
    ? 'ارجاع‌ها در یادداشت‌ها · از '+incoming.length.toLocaleString('fa')+' آیه · به '+outgoing.length.toLocaleString('fa')+' آیه'
    : 'Citations in notes · '+incoming.length+' incoming · '+outgoing.length+' outgoing';
  details.append(summary);
  // One directed pair per link. Only create the potentially long lists on demand.
  details.addEventListener('toggle',()=>{
    for (const [refs,label] of [
      [incoming,fa?'در یادداشت‌های این آیات به آیهٔ بالا ارجاع شده است':'Notes on these verses cite this verse'],
      [outgoing,fa?'آیات مورد استناد در یادداشت‌های آیهٔ بالا':'Verses cited in the notes on this verse']
    ]) {
      if (!refs.length) continue;
      const group = document.createElement('div');
      group.className = 'verse-connection-list';
      const heading = document.createElement('strong');
      heading.textContent = label;
      group.append(heading);
      for (const ref of refs) {
        const other = verses.get(ref);
        const item = document.createElement(other ? 'a' : 'span');
        item.dir = 'ltr';
        item.textContent = fa ? ref.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]) : ref;
        if (other) {
          item.href = other.url;
          item.title = other.title;
          item.setAttribute('aria-label',other.title);
        }
        group.append(item);
      }
      details.append(group);
    }
  },{once:true});
  details.open = expanded;
  row.append(details,tool);
  return row;
}
