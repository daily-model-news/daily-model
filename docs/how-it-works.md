# How it works

This follows one edition from the sources to the phone.

## 1. Collecting (`python -m collector`)

| Step | File | What happens |
|---|---|---|
| Read TLDR | `tldr.py` | Finds the latest issue and reads each story, its summary and its link. Sponsored items are left out. An issue more than 3 days old is ignored |
| Find big stories | `big_stories.py` | Splits TLDR's issue headline at the commas and matches each part to a story |
| Read the feeds | `feeds.py` | Reads the other sources, keeping stories from the last 36 hours that weren't in an earlier edition |
| Combine | `merge.py` | Joins stories that share a link or most of their headline words |
| Check links | `links.py` | Opens every link. See below |
| Bring in articles | `articles.py` | Opens each TLDR link and picks out the full article. See below |
| Find pictures | `pictures.py` | Takes the picture the page offers for sharing, or else one from inside the article. Logos and site banners are skipped |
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
  Five words chosen at random are strong enough. A phrase you thought of may not be.
- Changing it protects only what is locked afterwards. Older copies stay in git history and still open
  with the old passcode.
- A passcode that doesn't fit the locked editions stops the job and changes nothing.
- The phone keeps a key made from the passcode, not the passcode itself.
- `data/locked/lock.json` isn't secret. Keep it, because replacing it signs the phone out.
- A forgotten passcode can't be recovered from the locked files.

What stays visible to anyone: the app's code, names in recent stories that aren't explained yet, the dates of editions, their file sizes, and which
sources were unavailable. The first commits also list the lead headlines of December 21–24, 2026.

### Names without an explanation (`python -m collector.new_names`)

After locking, the job lists names in the last 14 editions that `web/glossary.json` doesn't explain, and saves
them to `data/new-names.json`. It goes by how names are written, so people and places slip in. The cloud
tasks in [ai-checks.md](ai-checks.md) turn the useful ones into explanations for a person to approve.

## 3. Publishing (`.github/workflows/daily.yml`)

GitHub runs the job at 17 minutes past midnight, 1, 3, 5, 7, 9 and 11 AM, and 1 PM, São Paulo time. GitHub
often starts runs late or skips them, which is why there are so many. The first edition after midnight is
short, and grows when TLDR arrives in the morning. Each run unlocks past editions,
collects the news, locks the result, saves it to the repository, and publishes the site.
`python -m collector.site` puts the app and the locked editions together in `site/`. The app's version
is made from its files' contents, so phones update whenever any file changes.

Every run checks the code first. Code that fails is never published.

The work is split so that a hostile web page has nothing to steal:

| Part | Can read web pages | Can see the passcode | Can change the site |
|---|---|---|---|
| Sealed container that collects the news | Yes | No | No |
| Lock and save | No | Yes | Saves locked editions |
| Publish | No | No | Yes |

`web.py` treats every page as hostile. It opens only secure public sites, checks each redirect, and stops
at a fixed size and time. Story details never appear in GitHub's logs, which are public.

## 4. Reading (`web/`)

- `app.js` reads the address after `#` and draws the matching screen from `screens/`.
- `screens/edition.js` lays out the front page: the lead, big pictures, small rows, then a group for each
  section. Stories without a picture gather under "In brief".
- `movement.js` moves forward, back or sideways between screens, and not at all with Reduce Motion on.
- `service-worker.js` keeps copies for offline use. News comes from the network first, then the copy.
- The name and the tabs belong to `index.html`, so they stay still while screens move between them.
- `message.js` briefly says what a tap did, such as following a company.
- `updates.js` keeps an open app up to date. It looks for news and a new version of the app when you return
  to it, every 5 minutes while it's open, and when a new day begins. A new version waits until you aren't
  in the middle of reading.
- `opening.js` shows the logo for about a second, while the first screen gets ready behind it.
- A movement starts as soon as you tap. If the news isn't ready, it moves to a placeholder, and nothing
  on the page changes until the movement ends. See `whenStill` in `movement.js`.
- The app opens from the phone's own copy, then checks for newer news and redraws only if there is some.
  Pictures load as you scroll near them, and long lists are drawn the same way.
- Arrows beside the date lead to the days on either side. The day before is loaded ahead of time.
- `saved-stories.js` stores a full copy of each saved story on the phone.
- Following gathers stories about chosen companies and keywords. `interests.js` keeps the choices on the
  phone, and they never leave it. `matching.js` looks for the words in a story's headline, summary and
  sources, with no AI. `following-feed.js` reads past editions a week at a time, as you scroll.

- `glossary.js` finds explained words in a story, with no AI. Up to three lesser known ones fill the Background
  box, and every one has a dotted underline in the text. The phone does the matching, so a new explanation also
  reaches past editions and saved stories. `definition-panel.js` shows one when it's tapped.

## When something goes wrong

| Problem | Result |
|---|---|
| A source is down | It's skipped, and listed in the edition's `unavailable_sources` |
| TLDR is down | The other sources fill the edition |
| Fewer than 5 new stories | Nothing is saved, and the last edition stays up. From 11 AM, a day without an edition counts as a failed run |
| The script runs twice | The same day's edition is updated, never duplicated |
| TLDR is down on a later run | The fuller edition from the earlier run is kept |
| GitHub skips a run | The next one that day repairs it |
| A run fails | The last edition stays up, and GitHub can email you |
| A picture won't load | The app removes it and closes the gap |
