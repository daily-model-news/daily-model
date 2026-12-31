# Working on The Daily Model

A one-person AI news app. Simple and reliable beats clever.

Read `docs/how-it-works.md` for the whole story and `docs/common-changes.md` for step-by-step changes.
Run `./check.sh` before finishing. It runs every check at once.

## How data moves

```text
news sites  → collector/ → data/editions/*.json → data/locked/*.locked → site/ → the phone
              (Python)     (readable, private)    (locked, public)
model facts → collector/ → data/models/models.json ─────────────────────→ site/ → the phone
                           (public)
```

## Where things live

| To work on | Open |
|---|---|
| The order of the job's steps | `collector/__main__.py` |
| Sources, limits and other settings | `collector/settings.py` |
| The shape of the data | `collector/models.py`, and `web/types.d.ts`, which must match it |
| Reading a source | `collector/tldr.py`, `collector/feeds.py`, `collector/articles.py` |
| Choosing and ordering stories | `collector/big_stories.py`, `merge.py`, `sections.py`, `edition.py` |
| What many people are talking about | `collector/discussions.py`, and the looser match in `collector/merge.py` |
| Opening web pages safely | `collector/web.py`, `collector/links.py`, `collector/pictures.py` |
| The passcode lock | `collector/lock.py` and `web/lock.js`, which must match; `collector/vault.py` |
| Removing editions after a year | `collector/old_editions.py` |
| Which screen shows | `web/routes.js`, then `web/draw-screen.js`; `web/app.js` puts it on display |
| Explaining words and names | `web/glossary.json`, `web/glossary.js`, `web/definition-panel.js`; `collector/new_names.py` lists what is missing |
| The daily and weekly AI checks | `docs/ai-checks.md`, and `docs/ideas.md` for what has been suggested |
| The Models tab | `collector/model_report.py` for the facts, then `web/models.js`, `web/screens/models.js`, `web/charts.js` and `web/label-places.js` |
| Names shaped like a key, which are never published | `collector/secret_shapes.py` |
| Following | `web/interests.js`, `web/matching.js`, `web/following-feed.js`, `web/screens/following.js` |
| A section's stories, and older ones on a quiet day | `web/section-stories.js` |
| The opening screen | `web/index.html` and `web/opening.js` |
| Checking for a new day or a new version | `web/updates.js` |
| The short message after a tap | `web/message.js` |
| Where VoiceOver starts on a screen | `web/voiceover.js` |
| Movement between screens | `web/movement.js` and `web/design/movement.css` |
| A screen | `web/screens/` |
| Shared pieces of a screen | `web/parts.js` |
| Colors, type, spacing, components | `web/design/` |
| What is stored on the phone | `web/storage.js`, `web/saved-stories.js`, `web/read-stories.js`, `web/interests.js`, `web/service-worker.js` |
| The schedule and publishing | `.github/workflows/daily.yml` |

## Rules

- Simple and reliable beats clever. Use code, not AI, for anything a script can do.
- One job per file. Use plain, full names. Comments say why, not what.
- The collector is Python with strict types. The app is plain JavaScript with JSDoc types, and has no
  build step or packages.
- Settings live in `collector/settings.py`. Colors, sizes and spacing live in `web/design/tokens.css`.
- Build screens only from the components in `web/design/`.
- Every fix gets a test that fails without it.

## Safety

- Everything in `web/` and `data/locked/` is public. No secret may ever go there, or into git.
- The passcode exists only as a GitHub secret and in the reader's head. The step that reads web pages must
  never get it, or a GitHub token.
- Every page from the internet may be hostile. Open pages only through `collector/web.py`.
- GitHub's logs are public. Print story details only through `collector/log.py`.
- Text from the internet goes through `escapeText` and links through `safeUrl` before display.
- One bad source must never stop an edition.
- Tests use samples in `tests/samples/`, never today's data, so new data can't fail a check and stop the news.
