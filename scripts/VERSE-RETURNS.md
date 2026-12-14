# Reciprocal Quran references

An authored cross-reference A → B is primary. A note displayed under B
linking back to A is stored in B's source HTML. Its permanent identifier
is A>B (ASCII chapter and verse, no padding). The research index attaches
it to that primary edge in `returns.fa` or `returns.en`, separate from
`evidence`. If both directions already exist as authored references,
retain both. An inline reflection citation alone does not cover a panel.

1. Run `python3 scripts/verse-links.py --verse 3:95` for the verse being
   edited. Read incoming evidence, the existing return notes, and both
   source units before editing. Preserve the target's existing
   cross-reference panel even if there is no reflection yet. The opening
   surah keeps its units in the chapter index.
2. Add individually linked verse anchors to the authored list in both
   languages. Check plain numbers and ranges by hand, including any items
   in the research review queue. Exclude citations of other scriptures,
   articles and unrelated prose. Do not put a link to an existing return
   in the authored list a second time. When reviewing a return, edit its
   span in place and keep its origin. If new independent research truly
   justifies a new primary reference in its place, review both languages
   and preserve the original cross-reference at the other end.
3. Run `python3 scripts/verse-returns.py` for the missing pairs. Review
   each reason in context. Write an external UTF-8 JSON file with one
   entry per missing pair. The key names the authored direction, not
   the direction of the link being installed. Example:

```json
{
  "3:95>16:123": {
    "fa": "فرمان پیروی از راه ابراهیم که اینجا خطاب به محمد است، در آل‌عمران به صورت جمع به مخاطبان قرآن ابلاغ می‌شود.",
    "en": "The command addressed here to Muhammad to follow Abraham’s way is conveyed in the plural to the Quran’s audience in Al Imran."
  }
}
```

4. Run `python3 scripts/verse-returns.py --install /path/to/notes.json`.
   The installer adds missing rows only. It does not overwrite prior
   notes, create reflections or change word boxes. Inspect the diff.
   Orphaned, duplicate and misdirected returns need source review.
5. Run `python3 scripts/verse-returns.py`, `python3 scripts/test_verse_links.py`,
   and the usual reflection and word-box checks. After the normal site
   build including `python3 scripts/prepare-verse-research.py _site`, run
   `python3 scripts/check-verse-research.py _site`. The deployment check
   compares the rendered panels with the index in both languages.
   Inspect representative reference buttons on desktop and mobile.
