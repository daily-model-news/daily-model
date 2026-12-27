/* The app's icons, drawn as outlines on a 24 by 24 grid. */

/** @type {Record<string, string>} */
const iconPaths = {
  today: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1M7 8.5h7M7 12h7M7 15.5h4',
  following: 'M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11',
  models: 'M4 20h16M7 20v-7M12 20V5M17 20V10',
  open: 'M6 11h12v9H6zM9 11V7.5a3.5 3.5 0 0 1 6.8-1.2',
  saved: 'M7 4h10v16l-5-4-5 4z',
  outward: 'M8 16 16 8M9 8h7v7',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  add: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
};

/**
 * Returns the markup for one icon. Icons are decorative, so they always sit beside a label.
 * @param {string} name
 */
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[name]}"/></svg>`;
