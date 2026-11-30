# Article AI Summary Implementation Plan

> Execute inline with superpowers:executing-plans; user already opted out of stepwise confirmation.

**Goal:** All current public articles include honest, readable AI summaries.
**Architecture:** Astro frontmatter stores AI text and content fingerprint; server-side utility filters stale/private data; a native disclosure component progressively enhances static text with one-shot typing.
**Tech Stack:** Existing Astro, TypeScript, native CSS and browser APIs; no new dependencies or paid services.
**Spec:** docs/superpowers/specs/2026-11-30-article-ai-summary.md

## Constraints and review focus
- Never show summary for draft, protected or template posts.
- Existing descriptions remain unchanged; generated text is plain escaped text.
- No runtime model calls, secret handling, or fake AI progress.
- Test changed title/body, CRLF normalization, absent data and privacy filtering.
- Verify no-JS text, mobile, dark mode, fold/unfold, full-text skip and Astro navigation cleanup.

## Tasks
- [ ] Add scripts/check-article-summary.cjs first; run to observe missing utility failure.
- [ ] Add src/utils/article-summary.ts, schema fields and 9 source-grounded frontmatter summaries; pass utility tests.
- [ ] Add AiSummary.astro, journal-ai-summary.css and article-summary.ts controller; integrate before cover and with journal-navigation lifecycle.
- [ ] Add coverage check to journal suite and authoring documentation (future articles need explicit summary generation).
- [ ] Run Astro check, full build and 31 journal scripts; verify rendered desktop/mobile and interactions.
- [ ] Review diff, commit, push and verify Vercel production under existing publication authorization.
