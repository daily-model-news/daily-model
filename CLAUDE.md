# Working on The Daily Model

A one-person AI news app. Simple and reliable beats clever.

- Read `docs/how-it-works.md` first. Run `./check.sh` before finishing.
- Use code, not AI, for anything a script can do.
- The collector is Python with strict types. The app is plain JavaScript with JSDoc types, and has
  no build step or packages.
- One job per file. Use plain, full names. Comments say why, not what.
- Settings live in `collector/settings.py`. Colors, sizes and spacing live in `web/design/tokens.css`.
- Build screens only from the components in `web/design/`.
- One bad source must never stop an edition.
- Every page from the internet may be hostile. Open pages only through `collector/web.py`, and print
  story details only through `collector/log.py`, because GitHub's logs are public.
- The step that reads web pages must never get the passcode or a GitHub token.
- Text from the internet goes through `escapeText` and links through `safeUrl` before display.
- Never commit `data/editions/`, keys or passwords. Only locked copies may enter `site/`.
- `collector/lock.py` and `web/lock.js` must always match.
