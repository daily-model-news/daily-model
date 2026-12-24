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

## 2. Building the site (`python -m collector.site`)

Copies the app into `site/`, and adds a locked copy of every edition. The app's version is made
from its files' contents, so phones update whenever any file changes.

### The lock

The site is public, so its editions are locked with a passcode (`lock.py`, and `web/lock.js` on
the phone).

- The readable editions never leave `data/editions/`.
- The passcode comes from the `DAILY_MODEL_PASSCODE` setting, or the script asks for it. It is never
  saved in the project.
- It must have at least 16 characters, because anyone can download the locked files and keep guessing.
- The phone keeps a key made from the passcode, not the passcode itself.
- `data/lock.json` isn't secret. Keep it, because replacing it signs the phone out.
- A forgotten passcode can't be recovered. Build the site again with a new one, then enter it on
  the phone. Saved stories aren't affected.

What stays visible to anyone: the app's code, the dates of editions, and their file sizes.
In git, `data/archive.json` also shows each day's lead headline.

## 3. Reading (`web/`)

- `app.js` reads the address after `#` and draws the matching screen from `screens/`.
- `service-worker.js` keeps copies for offline use. News comes from the network first, then the copy.
- `saved-stories.js` stores a full copy of each saved story on the phone.

## When something goes wrong

| Problem | Result |
|---|---|
| A source is down | It's skipped, and listed in the edition's `unavailable_sources` |
| TLDR is down | The other sources fill the edition |
| Fewer than 5 new stories | Nothing is saved, and the last edition stays up |
| The script runs twice | The same day's edition is replaced, never duplicated |
| A picture won't load | The app removes it and closes the gap |
