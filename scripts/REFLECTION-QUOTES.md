# Quran quotations inside authored reflections

Install semantic markup in the original verse unit or included reflection source, not `_site` and not a per-verse stylesheet.

```html
<p class="arabic-text" lang="ar" dir="rtl">«قَدْ كَانَ لَكُمْ آيَةٌ فِي فِئَتَيْنِ الْتَقَتَا»</p>
<p class="translation">«در دو گروهی که به هم رسیدند، نشانه‌ای برای شما بود.»</p>
```

Use the same classes in English. Translation text retains the page language and direction. Where a separate citation is authored, place it between the Arabic and translation (or after the translation) as `p.verse-ref` and verify its own installed verse anchor. Do not invent a citation, translation, or unavailable link. A citation combined with explanatory prose is not a standalone `verse-ref`.

Before installation:

- Identify standalone Quran excerpts from their actual Arabic text and context. Bold styling alone is not evidence. Inline quotations remain inline.
- Distinguish an associated translation from commentary, lexical discussion, another Arabic excerpt, and non-Quran quotations. Mark only the translation.
- Preserve all Arabic, translation and commentary wording, existing links, and word-button metadata. Structural repairs must not become editorial rewrites.
- For an existing approved Arabic class, retain its other classes and add the canonical `arabic-text`, `lang="ar"`, and `dir="rtl"` attributes.

Final checks:

1. Run `python3 scripts/check-reflection-quotes.py PATH...` and `python3 scripts/check-root-boxes.py PATH...` for both languages. The quotation checker finds verifiable unmarked excerpts and checks explicit Arabic attributes; human review is still required for translation association and excerpts with ellipses or alternate spelling.
2. Compare pre/post rendered text and word-button HTML for structural-only edits; neither may change.
3. Inspect both languages in a browser at desktop and phone widths: Arabic font, centered quotation/translation, citation layout, no horizontal overflow, and unchanged ordinary prose.
4. Report a build or preview limitation explicitly. Never claim a successful full build from a source-only preview.

## Shared presentation (approved November 30, 2026)

Keep the explicit source markup above. `reflection-quotes.mjs` and
`verse-typography.css` format the paired quotation on screen: Arabic at 7/6 of
translation size (28/24), centered upright translation in dark warm brown (with
an accessible lighter color in dark mode), quotation marks unless already
present, and the linked citation after the translation. Do not add a gold divider
between Arabic and translation. Ordinary commentary and main reader verses keep
their existing appearance. Existing reference nodes and their links are moved,
not rewritten. Persian and English use their respective quotation marks.

The default layout applies this same presentation to generated shared article
verses and principle evidence, not just verse reflections. A normal build and
deployment distributes the shared assets. Source translations, canonical text,
and authored article/principle reasoning are not changed by presentation code.

Reflection comparison tables use semantic `table`, `thead`, `tbody`, and `th`
markup. The shared formatter provides borders, cell spacing, equal comparison
columns in a three-column table, trailing references on a separate line, and a
keyboard-focusable horizontal scroll region on narrow screens. Avoid per-verse
styles. Verify both languages and light/dark modes at desktop and mobile widths.

Opening basmalas are excluded from quotation formatting: preserve their original Arabic size and translation presentation, including links and exact approved wording. The basmala can sit outside `.ayah-block`; do not rely on that wrapper alone to protect it.
