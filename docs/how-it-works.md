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

Articles appear in full only when the source puts them in its own feed for readers
(`shares_full_articles` in `settings.py`). Other pages aren't copied: that breaks whenever
a site changes, and many publishers don't allow it.

## 2. Building the site (`python -m collector.site`)

Copies the app and editions into `site/`. The app's version is made from its files' contents,
so phones update whenever any file changes.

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
