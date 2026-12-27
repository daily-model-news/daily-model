/* The shapes of the files the collector writes. They match collector/models.py. */

export interface Link {
  name: string;
  url: string;
  status: 'working' | 'unchecked';
}

export interface Picture {
  url: string;
  width: number;
  height: number;
  credit: string;
}

export interface Story {
  id: string;
  section: string;
  headline: string;
  summary: string;
  teaser: string;
  summary_source: string;
  article: string[];
  article_source: string;
  links: Link[];
  picture: Picture | null;
}

export interface Edition {
  date: string;
  stories: Story[];
  lead_id: string;
}

export interface ArchiveEntry {
  date: string;
  story_count: number;
  lead_headline: string;
}

export interface DatedStory {
  story: Story;
  date: string;
}

/** A company or keyword the reader follows. */
export interface Interest {
  id: string;
  name: string;
  alsoFinds: string[];
}

export interface FollowedStory extends DatedStory {
  /** The name of the first interest it matched. */
  interest: string;
}

/** A saved story is a full copy, so it outlives the edition it came from. */
export interface SavedStory {
  id: string;
  date: string;
  savedAt: number;
  story: Story;
}

/** How to turn the passcode into a key. Written by collector/lock.py. */
export interface LockSettings {
  salt: string;
  rounds: number;
}

/** A word or name the app can explain, from glossary.json. */
export interface Definition {
  name: string;
  kind: 'term' | 'product' | 'company' | 'topic';
  /** Every wording to look for. One in small letters is found with any capitals. */
  finds: string[];
  /** Widely known, so it can be tapped but never fills the Background box. */
  isFamiliar?: boolean;
  explains: string;
  /** The day a person or an AI last made sure it was right. */
  checked: string;
}

/* The Models tab, from data/models.json. */

export interface RankedModel {
  name: string;
  company: string;
  is_open: boolean;
  /** Out of 100. */
  score: number;
  tests: number;
}

export interface RankedGroup {
  id: string;
  name: string;
  covers: string;
  test_count: number;
  ranked: RankedModel[];
  too_new: string[];
}

export interface PricedModel {
  name: string;
  company: string;
  is_open: boolean;
  overall: number;
  read_price: number;
  written_price: number;
  is_makers_price: boolean;
}

export interface RecordScore {
  date: string;
  name: string;
  company: string;
  overall: number;
}

export interface NewModel {
  date: string;
  name: string;
  company: string;
  is_open: boolean;
  read_price: number | null;
  written_price: number | null;
}

export interface ModelReport {
  updated: string;
  groups: RankedGroup[];
  priced: PricedModel[];
  best_records: RecordScore[];
  open_records: RecordScore[];
  newest: NewModel[];
}

/** One line of What's new: a model, a launch story, or a model with a story about it. */
export interface NewsItem {
  date: string;
  company: string;
  model?: NewModel;
  launch?: DatedStory | undefined;
}

/** Everything a screen needs to draw itself. */
export interface ScreenContext {
  edition: Edition;
  archive: ArchiveEntry[];
  notice: string;
}
