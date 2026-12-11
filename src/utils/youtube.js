/** YouTube URL helpers — detect video IDs and build thumbnail/embed URLs. */

const ID_PATTERNS = [
  /(?:youtube\.com\/watch\?[^#]*v=)([\w-]{11})/,
  /(?:youtu\.be\/)([\w-]{11})/,
  /(?:youtube\.com\/embed\/)([\w-]{11})/,
  /(?:youtube\.com\/shorts\/)([\w-]{11})/,
  /(?:youtube\.com\/live\/)([\w-]{11})/
];

/** Extract an 11-char YouTube video ID from any common URL form (or bare ID). */
export const getYouTubeVideoId = (url) => {
  if (!url || typeof url !== 'string') return null;
  const u = url.trim();
  for (const p of ID_PATTERNS) {
    const m = u.match(p);
    if (m) return m[1];
  }
  return /^[\w-]{11}$/.test(u) ? u : null;
};

export const isYouTubeUrl = (url) => getYouTubeVideoId(url) !== null;

/** maxresdefault first, hqdefault as fallback (handled by caller on error). */
export const getYouTubeThumbnailUrl = (id, quality = 'maxresdefault') =>
  `https://img.youtube.com/vi/${id}/${quality}.jpg`;

export const getYouTubeEmbedUrl = (id, autoplay = true) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=${autoplay ? 1 : 0}&rel=0`;
