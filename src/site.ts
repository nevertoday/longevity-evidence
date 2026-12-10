// The deployed address. Canonical and hreflang URLs use it; override with SITE_ORIGIN for a fork.
export const SITE_ORIGIN = (process.env.SITE_ORIGIN ?? 'https://longevity.xiaoxiaodong.ai').replace(/\/+$/, '');

// localStorage key the kit's boot.js uses for the reader's appearance choice.
export const APPEARANCE_KEY = 'healthy-ui';
// localStorage key for the reader's saved studies: a JSON array of study ids, newest first.
export const SAVED_KEY = 'healthy-saved';

export const SOURCE_REPO = 'https://github.com/nevertoday/longevity-evidence';

export const UPSTREAM_CONTRIBUTING = 'https://github.com/geekan/HowToLiveLonger/blob/main/CONTRIBUTING.md';
// The language the reader last picked in the language menu; the root address goes there before the browser's own.
export const LANG_KEY = 'healthy-lang';
// The direction the reader picked for each guessed study, keyed by id; right or wrong is worked out from the page.
export const GUESS_KEY = 'healthy-guesses';
// Studies the reader has opened (page or quick look), newest first.
export const SEEN_KEY = 'healthy-seen';
