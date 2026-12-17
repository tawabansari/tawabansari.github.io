# Forqan website editorial rules

## Persian prose and link labels

Use Persian wording for English terms and names in visible Persian content, including reflection prose and link labels. Correct English wording supplied in a Persian draft during installation instead of copying it unchanged. For example, render the theological movement Free Grace as `جریان الهیاتیِ فیض رایگان` and keep its source link on the Persian wording. Check the completed Persian text for remaining English words. Preserve Arabic quotations, actual URLs, code, and technical metadata.

## Separate files for Quranic principles

Store each principle in its own `_data/principles/{id}.json` file, with Persian and English content together. The filename must match the permanent principle ID. Add future principles as new files in this folder; do not recreate a combined principles content file. Preserve existing page URLs and keep both languages synchronized when editing. Follow `scripts/PRINCIPLES.md` for page stubs, review markers, and validation.

## Principle titles, numbering, and topics

When the user revises a principle, suggest a clearer title in Persian and English as part of the editorial review; distinguish a wording improvement from a change in meaning. Do not silently change an approved title's meaning. Display numbers belong to the directory renderer, not principle titles, IDs, URLs, or content. Recompute consecutive numbers for the visible list after filtering and sorting. A principle may belong to multiple topic filters without duplicating its content file. Title, numbering, or category changes alone do not mark a principle editorially reviewed.

## Fixed translation of the basmala

The user approved the following exact translations of `بسم الله الرحمن الرحیم` (including its Arabic spelling/diacritic variants). Use these in all new and edited website content, article openings, verse translations, templates, and generated PDF/export openings.

- Persian: به نام آن معبود یگانه؛ فرارحمن، با رحمت فراگیر؛ فرارحیم، با رحمت ویژه.
- English: In the name of The God, the Entirely Merciful, the Especially Merciful.

Preserve this wording, capitalization, spelling, and punctuation. In Persian, write `فرارحمن` and `فرارحیم` as shown, without an intervening space. Do not substitute older formulations such as “By Name of”, “The-God”, “The Merciful / The Compassionate”, or the former Persian opening.

Existing inline links may wrap parts of the translation, but the rendered sentence must remain exactly the approved text. Preserve the Arabic original. This rule standardizes the complete basmala translation; it does not authorize rewriting other verses or general lexical/theological explanations of individual words.

When changing shared rendering or PDF code, verify that both language outputs still use these exact sentences. Search existing source content for older complete basmala translations when adding or importing articles.

## Preserve the distinction between Nabi and Rasul

Apply this approved Forqan editorial rule to all new Persian and English translations, word boxes, reflections, and subsequent revisions. Preserve the exact Quranic title rather than substituting one title for the other, even when a person holds both roles.

- `نبي` → Persian `نبی`; English `Prophet`. Do not render it as `پیامبر`, `فرستاده`, or `Messenger`.
- `رسول` → Persian `فرستاده`; English `Messenger`. Although `پیامبر` can denote a bearer of a message, use `فرستاده` as the standard equivalent to preserve the distinction. Do not substitute `نبی` or `Prophet`.
- Preserve both titles separately when both occur: `رَسُولًا نَبِيًّا` → `فرستاده‌ای و نبی` / `a Messenger and a Prophet`. For example, `نَبِيُّهُمْ` → `نبی‌شان` / `their Prophet`.

For word boxes, distinguish the general root meaning from the contextual meaning:

- Nabi, `ن ب أ`: brief root meaning `خبر مهم، آگاهی و نبأ.` / `Important news, awareness, and divine tidings.` Context: `نبی؛ دریافت‌کننده آگاهی و خبر الهی.` / `Prophet; a recipient of divine knowledge and news.` Adapt pronouns and context accurately without replacing the title. This news is not necessarily prediction of future events; do not define Prophet solely as a foreteller.
- Rasul, `ر س ل`: brief root meaning `فرستادن، روانه کردن و رساندن.` / `Sending, dispatching, and conveying.` Context: `فرستاده؛ مأمور رساندن پیام.` / `Messenger; one commissioned to convey the message.` Adapt pronouns and context accurately.

Keep direct translations limited to the equivalent of the title used in the Arabic. Discussion of the roles and possible wisdom in the choice of title belongs in the reflection, not in added interpretive wording in the verse translation. Preserve the Quran's lexical distinctions rather than merging them through customary translation habits.

## Verse ranges in reflections

When supplied reflection text cites a range of verses, expand it into individually written surah-and-verse references in both Persian and English so each verse can be referenced separately. Link each reference to its own verified, installed verse anchor. If a verse is not yet available on the site, retain its individual reference as plain text rather than inventing a destination. Apply this also to the accompanying cross-reference entry when it repeats the range.

## One established root box for Allah

The root box for `الله` is already installed and approved in Persian and English. Reuse that language's existing basmala Allah box for every occurrence in Quran verses, even when the supplied text or master prompt does not mention this rule. Do not write a new definition, paraphrase the approved text, or create a verse-specific alternative.

Use the installed Allah button in `quran-reflection/fa/002-al-baqarah/index.html` and `quran-reflection/en/002-al-baqarah/index.html` as the respective canonical sources. Copy its `data-root`, `data-root-meaning`, `data-context`, and `data-learn-more` exactly. The root-study destinations are `/quran-terminology/fa/roots/a-l-h/` and `/quran-terminology/en/roots/a-l-h/`. Do not add conflicting root notes or alternative concept links.

Apply the same definition and link to diacritic/spelling variants and attached forms such as `بالله`, `لله`, `والله`, `فالله`, `فلله`, `ولله`, `تالله`, `وتالله`, `ءالله`, `أبالله`, and `اللهم`. Preserve the actual Arabic word, its `data-word`, and any accurate word-specific transliteration. Match the word carefully; do not change other words merely because they contain similar letters, or apply this rule to every word sharing the root أ ل ه.

This rule concerns the root-box metadata, not verse translations or Arabic text. Change the shared definition only if the user explicitly requests it; then keep all occurrences consistent in the affected language.

## Check reflection status before editing an existing verse

When an incomplete root box is encountered, check both language units and any included reflection files first. If neither language has a reflection, the user authorizes completing missing root summaries and contextual meanings in both languages without another request. Verify each meaning against the verse and the relevant study. Preserve existing valid content, canonical shared boxes, Arabic, translations, provisional status and references. Do not generate a reflection. Report uncertainty instead of guessing.

If either language already has a reflection, consult the user and obtain explicit direction before changing that verse in either language, including word boxes and technical corrections. Report issues with their location and leave them unchanged meanwhile. This takes precedence over automatic fixes and link-only root enrichment below. The standing instruction for reciprocal references authorizes only the separate return entries, not edits to existing verse content.

## Preserve word boxes in verses with existing reflections during root installation

When installing or updating a root study, preserve the existing word-box text and metadata in verses that already have a ta'wil/reflection, in both Persian and English. Check the verse for existing reflection content (including `data-type="reflection"` and any included reflection files) before preparing edits. Do not replace the root label, brief root meaning, verse-specific meaning, transliteration, or notes with content from the root study. Do not remove existing notices or fill missing text fields in these protected boxes as part of root installation.

Only add the relevant `data-learn-more` root-study link when it is missing. Preserve existing links; report a conflicting link for separate review. Publishing a root study must not cause shared rendering or enrichment code to overwrite these authored boxes. Make changes to protected box text only when the user explicitly requests those changes separately.

This protection takes precedence over the completeness and placeholder-cleanup rules below during root installation. A link-only addition does not authorize completing or rewriting other fields or surrounding word boxes. If a content check identifies a pre-existing issue in a protected box, report it without changing the protected text. Before installation, verify that the only differences in protected boxes are the permitted missing-link additions.

## Complete verse word boxes

For every newly installed or edited verse in both languages, lexical words with a `data-root` must have both a nonempty `data-root-meaning` (the general brief root meaning) and a separate `data-context` (the meaning in this verse). A contextual explanation or a root-study link does not replace the general root summary. Reuse an appropriate established summary from the same language's installed root study or word box; verify that it fits the word's root and sense. Preserve the canonical Allah metadata above. Grammatical words and proper names without an assigned lexical root should retain their appropriate notes rather than receive invented roots.

Before delivery, run `python3 scripts/check-root-boxes.py` with the paths of the new or edited verse units in both languages, alongside the relevant content checks. Do not treat word counts, valid links, or the presence of `data-context` alone as proof that word boxes are complete.

## No placeholder grammar notices in completed verse boxes

When installing supplied translations and reflections, remove the generic `data-root-note` notice “واژهٔ دستوری؛ ریشهٔ اشتقاقی برای این کاربرد درج نمی‌شود.” / “Grammatical word; no derivational root is assigned for this use.” from grammatical-word buttons once their specific role and contextual meaning are provided. Show the useful grammatical explanation and verse meaning without an added explanation of why no root is assigned. Preserve substantive grammatical notes and unresolved-study notices; do not remove placeholders from unfinished verses merely for consistency.

## Related studies belong in cross-references

For Quran verse units in both languages, place the separate related-studies list inside the `data-type="cross-reference"` details, after the verse references, under its own related-studies heading. Do not append that list inside the reflection details. Preserve inline research links that form part of the authored reflection prose.


## Link Quranic concepts in authored reflections

Before each new verse or research task, check the live Persian concept directory at `https://forqan.co/fa/quran-terminology/` and, for English output, `https://forqan.co/en/quran-terminology/` for new studies, changed routes, and newly available language counterparts. Compare with the current catalog and `scripts/CONCEPT-LINKING.md`; the guide is a starting inventory, not a closed list. Read the relevant destination before choosing it. If live access fails, use repository evidence and report that limitation outside publishable prose.

Follow `scripts/CONCEPT-LINKING.md` for the bilingual keyword-to-study inventory and contextual restrictions. Link the first meaningful occurrence of an applicable concept in the reflection, normally once per concept per reflection. Match meaning, not just spelling or search aliases; do not automatically link ambiguous words. Preserve authored prose, existing valid links, and the distinction between concept articles, principles, and root studies. Do not change Arabic verse text, direct translations, word-button metadata, or canonical Allah boxes through this rule. Do not bulk-edit previous verses outside the current request.

Verify actual destinations separately in each language; never invent English routes by replacing `/fa/`. Use clean URLs without tracking parameters. If an English counterpart is missing, leave the English term unlinked and report the missing counterpart; use a clearly labeled Persian reference only when useful. Include substantively relevant concept studies in the related-studies list within cross-references. Check coverage, working links, appropriate meaning, and excessive repetition before delivery.


## Fixed English rendering of Ruh al-Qudus

Render `روح القدس` (including spelling and diacritic variants such as `روح القدوس`) as **Spirit of The Holy** in all English Quran translations, quoted verses, reflections, word-box text, root studies, articles, and descriptive metadata. Preserve this exact capitalization; do not substitute “Holy Spirit” or “The Holy Spirit,” and do not prepend another “the.” Apply this consistently in new content and revisions. Preserve Arabic text and existing URLs and anchors.

This translation rule concerns the Quranic expression. Retain the conventional term “Holy Spirit” in clearly identified descriptions or quotations of Christian doctrine and historical councils. Do not conflate `القدس` in this expression with the distinct divine epithet `القدوس` (The All-Holy).

## Explicit Quran quotations in reflections

Follow `scripts/REFLECTION-QUOTES.md` when installing or revising reflections. Standalone Quran quotations must use `<p class="arabic-text" lang="ar" dir="rtl">`; their associated translations use `<p class="translation">`. A separate verse citation uses `<p class="verse-ref">` with a verified installed anchor. Do not infer Quran quotations from bold type alone or classify surrounding commentary as translation. Preserve wording and word boxes. Run `python3 scripts/check-reflection-quotes.py` on the edited units and inspect both languages at desktop and mobile widths before delivery. Source markup is required; runtime detection and local build output are not substitutes.

## Shared Quran quotations in articles and concept studies

Use the shared verse mechanism documented in `scripts/SHARED-QURAN.md` for standalone Quran quotations in articles and concept studies. Store individual references in an empty block, for example `<div class="shared-verse-placeholder" data-quran-verses="2:155 2:156"></div>`, instead of maintaining separate copies of Arabic text and direct translations. The normal full build resolves each reference from the canonical Quran reader in the article's language and displays every verse independently. Preserve existing anchors when converting older quotations.

Keep article explanations and ta'wil outside the shared block. Never automatically import a verse's reflection into an article or rewrite article reasoning when its source translation changes. Retain the fixed basmala opening. Inline Arabic terms, poetry, prayers and hadith are not automatically Quran quotations. Run `python3 scripts/test_shared_quran.py` and, after the full build, `python3 scripts/check-shared-quran.py _site` for changes to this mechanism or shared quotations.

## Shared nas word box

All ناس / الناس word boxes, including attached prepositions and conjunctions, use the exact bilingual definition in `_data/nas-word-box.json`. The user explicitly approved identical general and contextual text across all occurrences, including verses with existing reflections. Never choose أ ن س versus ن و س based on verse context. Keep Arabic, transliteration, translations, and existing study links unchanged. Display the derivation note immediately after Root using `data-root-note-position="after-root"`. When editing these words, run `python3 scripts/sync-nas-word-boxes.py --write`, then `python3 scripts/sync-nas-word-boxes.py` to verify consistency. Only revise the shared definition with explicit user authorization.

## Reciprocal verse references

For every new or revised reflection in Persian and English, follow
`scripts/VERSE-RETURNS.md`. Start by reading the existing cross-reference
panels and the incoming evidence for the verse. Keep collected returns
when adding a reflection. For each explicit verse in the authored
cross-reference list, verify the primary link and add one bilingual
return in the destination's cross-references unless an authored reference
there already covers it. Include verses without reflections, leaving
translations, word boxes, provisional status and reflection status intact.
Do not infer primary links from prose, study links or return rows.

Write each short explanation from the receiving verse's perspective.
Review the original evidence in context. Avoid merely reversing a label
or copying its note. Flag weak or uncertain associations for editorial
review. Preserve the primary source identifier on the return. Never use
a return as independent evidence or generate a further return from it.
Run `python3 scripts/verse-returns.py` and the source and built checks
in the guide. Report new, retained, reviewed and unresolved references
and any bilingual or destination issues. Do not edit generated indexes.

## Technical and editorial review during verse installation

During each bilingual verse installation, check the verse, its word boxes,
citations, and relevant passages in linked studies. Correct clear technical
errors encountered in that work directly in the source when the intended
result is verifiable, such as a broken anchor with a known destination,
duplicate markup, or a stale availability notice. Preserve approved wording,
shared definitions, and citation provenance. Verify and report the fixes.

If passages appear to conflict in meaning, compare them in context, including
the corresponding language version. Leave the disputed wording unchanged
and report the two passages with their locations, the apparent disagreement,
and a concise question for discussion. Continue independent work. A difference
in phrasing alone does not establish a contradiction.

Before adding proposed material, compare it with the existing discussion in
both languages. Check whether the evidence supports the claim and what new
meaning, distinction, or evidence the addition gives the reader. If a proposal
is weak, unnecessary, or repeats an existing point at greater length, flag it
before insertion. Identify the overlap or gap in the reasoning and recommend
omission, a short clarification, or a link to the existing discussion as
appropriate. Preserve approved text and continue with independent changes.
