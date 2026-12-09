/**
 * IGDB serves every cover at several sizes from the same URL, with the size as a path
 * segment: .../t_cover_big/abc123.jpg. Swapping that segment picks a size; the "_2x"
 * variants are double resolution for sharp images on high-density screens.
 */
export type CoverSize = "thumb" | "cover_small" | "cover_small_2x" | "cover_big" | "cover_big_2x" | "720p";

export function coverAt(url: string | null, size: CoverSize): string | null {
  if (!url) return null;
  const absolute = url.startsWith("//") ? `https:${url}` : url;
  return absolute.replace(/\/t_[a-z0-9_]+\//, `/t_${size}/`);
}
