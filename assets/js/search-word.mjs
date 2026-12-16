import {normalize} from './search-utils.mjs';

// Normalize comparison keys only. Retain the long vowel in إِسلٰم and كِتٰب,
// and respect common spellings that omit it (هٰذا, الرَّحمٰن, عَلَىٰ).
export function wordKey(value) {
  const key=normalize(value.replace(/ـ/g,'').replace(/([اى])ٰ/g,'$1')
    .replace(/وٰة/g,'اة').replace(/ٰ/g,'ا')).replace(/ءا/g,'ا');
  return key.replace(/ها(ذ[اهی]|ولا)/g,'ه$1').replace(/ذالک/g,'ذلک')
    .replace(/رحمان/g,'رحمن').replace(/لاکن/g,'لکن')
    .replace(/(^| )([وفبکل]*)(ال)?الاه(?= |$)/g,'$1$2$3اله')
    .replace(/(^| )([وفبک]*)(اللاه)(?= |$)/g,'$1$2الله');
}

// A written hamza distinguishes otherwise identical keys, e.g. إيمان and أيمان.
// Retain the ordinary folded key for keyboards without a hamza.
export function specificKey(value) {
  if (!/[أإ]/.test(value) || /\s/.test(value)) return '';
  return value.split(/([أإ])/).map(part=>/^[أإ]$/.test(part)?part:wordKey(part)).join('');
}
