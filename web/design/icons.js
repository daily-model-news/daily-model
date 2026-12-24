/* The app's icons, drawn as outlines on a 24 by 24 grid. */

/** @type {Record<string, string>} */
const iconPaths = {
  today: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1M7 8.5h7M7 12h7M7 15.5h4',
  sections: 'M4 6h16M4 12h16M4 18h10',
  saved: 'M7 4h10v16l-5-4-5 4z',
  outward: 'M8 16 16 8M9 8h7v7',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
};

/**
 * Returns the markup for one icon. Icons are decorative, so they always sit beside a label.
 * @param {string} name
 */
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[name]}"/></svg>`;
