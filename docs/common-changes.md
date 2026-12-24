# Common changes

After any change, run `./check.sh`.

**Add or remove a source.** Edit `FEEDS` in `collector/settings.py`.

**Change how many stories appear, or how old they can be.** Edit the numbers at the top of
`collector/settings.py`.

**Move a kind of story to another section.** Edit the word patterns in `collector/sections.py`.
They're checked from top to bottom, and the first match wins.

**Rename or reorder sections in the app.** Edit `sections` in `web/parts.js`. A new section also
goes in `Section` in `collector/models.py`.

**Change a color, size or space.** Edit `web/design/tokens.css`. Everything uses those values.
Open `web/design/index.html` through a local server to see every component.

**Allow pictures on more stories.** Edit the `add_pictures` line in `collector/__main__.py`.

**Change the passcode.** Run `.venv/bin/python -m collector.site` and enter a new one. The phone asks
for it the next time it opens.

**Change the app's icon.** Edit `web/images/app-icon.svg`, then export it as PNG at 180 and 512.
