# Common changes

After any change, run `./check.sh`.

**Add or remove a source.** Edit `FEEDS` in `collector/settings.py`.

**Change how many stories appear, or how old they can be.** Edit the numbers at the top of
`collector/settings.py`.

**Move a kind of story to another section.** Edit the word patterns in `collector/sections.py`.
They're checked from top to bottom, and the first match wins.

**Rename or reorder sections in the app.** Edit `sections` in `web/parts.js`. A new section also
goes in `Section` in `collector/models.py`.

**Add a screen.** Write it in `web/screens/`, add its address to `web/routes.js`, and draw it in
`web/draw-screen.js`.

**Add a company to follow, or a product it should also find.** Edit `companies` in `web/interests.js`.
Never change a company's `id`, because phones remember it. How words match is in `web/matching.js`.

**Explain a word, product or company.** Add it to `web/glossary.json` in alphabetical order. `finds` lists every
wording to look for: one in small letters matches any capitals, and others must match exactly. Mark
widely known names `isFamiliar`, so they can be tapped but don't fill the Background box.
`data/new-names.json` lists names that aren't explained yet. To stop one being listed, add it to
`collector/ignored_names.txt`.

**Add another kind of news, such as sports.** Every edition already carries a `topic`. Give each entry in
`FEEDS` a topic, build one edition per topic in `collector/__main__.py`, and save them in a folder each.
Then add a topic strip above the sections in `web/screens/edition.js`.

**Change a color, size or space.** Edit `web/design/tokens.css`. Everything uses those values.
Open `web/design/index.html` through a local server to see every component.

**Add a company to the Models tab.** Add a line to `COMPANIES` in `collector/settings.py`. Use the same `id` in
`companies` in `web/interests.js` and in `web/design/company-symbols.js`. A test fails until all three match.

**Change the groups of tasks.** Edit `TASK_GROUPS` in `collector/settings.py`. Each test is a file in Epoch AI's
download, with the column that holds its score. Then update `modelViews` in `web/movement.js`. Keep to five
groups, so they fit on one line. Run `.venv/bin/python -m collector.model_report` to see the result.

**Change which pictures count.** Edit the limits at the top of `collector/pictures.py`.

**Change the front page.** `frontPage` in `web/screens/edition.js` decides how many stories are large, small or
swiped. The movement between screens is in `web/movement.js` and `web/design/movement.css`.

**Change the logo.** Edit `web/images/app-icon.svg`, save it again as the two PNG sizes beside it, and copy
its shapes into the opening screen in `web/index.html`. Phones show a new icon only after the app is
added to the home screen again.

**Change the passcode.**

1. Run `git pull`, then `.venv/bin/python -m collector.vault unlock` with the old passcode.
2. Run `.venv/bin/python -m collector.vault change` and choose a new one.
3. Update the `DAILY_MODEL_PASSCODE` secret on GitHub, under Settings → Secrets and variables → Actions.
4. Commit and push `data/locked/`. The phone asks for the new passcode the next time it opens.

**Change when it runs.** Edit the `cron` line in `.github/workflows/daily.yml`, and
`NEXT_EDITION_HOUR` and `EDITION_DUE_HOUR` in `collector/settings.py`.

**Update the pinned Python packages.** Use `pip-compile --generate-hashes --strip-extras` to rebuild
`requirements.txt` (from `pyproject.toml`), `requirements-checks.txt` (the same, with `--extra checks`)
and `requirements-lock.txt` (only `cryptography`, at the same version).
