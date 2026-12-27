# The Daily Model

A personal AI newspaper for the phone. Each day a Python script collects the
news and builds one short edition. The app shows it, and keeps it for offline reading.

GitHub runs it ten times a day and hosts the app, so no computer of yours has to be on.

No AI, database, account or server is involved. A passcode keeps the editions private.

## Set up

```bash
python3.11 -m venv .venv
.venv/bin/pip install -e '.[checks]'
npm install
```

`npm install` only adds tools that check the app's code. The app needs no packages.

## Use

| To do this | Run this |
|---|---|
| Build an edition: today's, or tomorrow's from 5 PM Mountain Time | `.venv/bin/python -m collector` |
| Build a past day | `.venv/bin/python -m collector --day 2026-12-23` |
| Update the Models tab | `.venv/bin/python -m collector.model_report` |
| Lock new editions | `.venv/bin/python -m collector.vault lock` |
| Get the newest editions from GitHub | `git pull`, then `.venv/bin/python -m collector.vault unlock` |
| Put the app and locked editions together in `site/` | `.venv/bin/python -m collector.site` |
| Open the app at http://localhost:4178 | `python3 -m http.server 4178 --bind 127.0.0.1 --directory site` |
| Run every check and test | `./check.sh` |

## Where things are

| Folder | What it holds |
|---|---|
| `collector/` | The Python script. Start with `__main__.py`, which lists the steps |
| `web/` | The app. Start with `app.js` |
| `web/design/` | The design system: colors, type, spacing and components |
| `data/locked/` | The locked editions, which are the only copies shared |
| `data/models/` | Public facts for the Models tab |
| `.github/workflows/daily.yml` | The job GitHub runs each day |
| `tests/` | Tests for the collector, and for the app in `tests/app/` |
| `docs/` | [How it works](docs/how-it-works.md) and [common changes](docs/common-changes.md) |

Readable editions stay out of git because they contain other publishers' writing.
