const VIDEO_EXT = /\.(mp4|mov|webm|m4v|3gp)$/i;

export function isVideoAttachment(item: {
  content_type?: string | null;
  original_filename?: string | null;
}): boolean {
  const mime = (item.content_type || "").toLowerCase();
  if (mime.startsWith("video/")) return true;
  return VIDEO_EXT.test(item.original_filename || "");
}
