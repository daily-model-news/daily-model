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

/** Everything a screen needs to draw itself. */
export interface ScreenContext {
  edition: Edition;
  archive: ArchiveEntry[];
  notice: string;
}
