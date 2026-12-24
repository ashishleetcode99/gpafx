/** Returns the 11-character video ID from a YouTube link, or null if there is none. */
export function getYouTubeId(url) {
  const match = String(url || "").match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:(?:embed|v|shorts|live)\/|watch\?(?:.*&)?v=))([\w-]{11})(?![\w-])/
  );
  return match ? match[1] : null;
}
