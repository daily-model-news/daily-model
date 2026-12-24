# How it works

This follows one edition from the sources to the phone.

## 1. Collecting (`python -m collector`)

| Step | File | What happens |
|---|---|---|
| Read TLDR | `tldr.py` | Finds the latest issue and reads each story, its summary and its link. Sponsored items are left out. An issue more than 3 days old is ignored |
| Find big stories | `big_stories.py` | Splits TLDR's issue headline at the commas and matches each part to a story |
| Read the feeds | `feeds.py` | Reads the other sources, keeping stories from the last 36 hours |
| Combine | `merge.py` | Joins stories that share a link or most of their headline words |
| Check links | `links.py` | Opens every link. See below |
| Bring in articles | `articles.py` | Opens each TLDR link and picks out the full article. See below |
| Find pictures | `pictures.py` | For big stories only, takes the picture the page offers for sharing. Logos and site banners are skipped |
| Arrange | `edition.py` | Ranks stories, leaves out those from earlier days, and saves the edition |

`sections.py` chooses a story's section from its words. `models.py` describes the data.

### What the link check decides

| Result | Meaning | What happens |
|---|---|---|
| Working | The page opened, on the site it should | Kept |
| Unchecked | The site turned the script away or was slow | Kept, since it usually opens for a person |
| Broken | The page is gone, or led to another site or a home page | Removed |

A story with no links left is dropped.

### Full articles

TLDR stories show the article from the page TLDR links to. The script reads only what a site
shows everyone. The story keeps just its summary and link when:

- the site's `robots.txt` asks scripts to stay away, or the site blocks them
- the page says it needs a subscription
- the page has no article in it, such as a PDF, a video or a page built entirely by JavaScript

Pictures, tables and some code samples inside articles are left out.

Other sources appear in full only when they put whole articles in their own feed
(`shares_full_articles` in `settings.py`).

## 2. Locking (`python -m collector.vault lock`)

The site and code are public, so editions are locked with a passcode (`lock.py` and `vault.py`, and
`web/lock.js` on the phone). `data/locked/` holds the only copies that are shared.

- Readable editions never enter git or the site.
- The passcode comes from the `DAILY_MODEL_PASSCODE` secret on GitHub. On a computer, the script asks.
- It must have at least 16 characters, because anyone can download the locked files and keep guessing.
- A passcode that doesn't fit the locked editions stops the job and changes nothing.
- The phone keeps a key made from the passcode, not the passcode itself.
- `data/locked/lock.json` isn't secret. Keep it, because replacing it signs the phone out.
- A forgotten passcode can't be recovered from the locked files.

What stays visible to anyone: the app's code, the dates of editions, and their file sizes.

## 3. Publishing (`.github/workflows/daily.yml`)

GitHub runs the job at 5:17 AM, 10:17 AM and 1:17 PM São Paulo time. Each run unlocks past editions,
collects the news, locks the result, saves it to the repository, and publishes the site.
`python -m collector.site` puts the app and the locked editions together in `site/`. The app's version
is made from its files' contents, so phones update whenever any file changes.

When code is pushed, every check runs first. Code that fails is never published.

## 4. Reading (`web/`)

- `app.js` reads the address after `#` and draws the matching screen from `screens/`.
- `service-worker.js` keeps copies for offline use. News comes from the network first, then the copy.
- `saved-stories.js` stores a full copy of each saved story on the phone.

## When something goes wrong

| Problem | Result |
|---|---|
| A source is down | It's skipped, and listed in the edition's `unavailable_sources` |
| TLDR is down | The other sources fill the edition |
| Fewer than 5 new stories | Nothing is saved, and the last edition stays up |
| The script runs twice | The same day's edition is updated, never duplicated |
| TLDR is down on a later run | The fuller edition from the earlier run is kept |
| GitHub skips a run | The next one that day repairs it |
| A run fails | The last edition stays up, and GitHub can email you |
| A picture won't load | The app removes it and closes the gap |
