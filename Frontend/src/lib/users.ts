/**
 * Two-letter initials for avatars: "Chalisa K." → "CK".
 * A single word uses its first letter and the next consonant: "Pakin" → "PK".
 */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const word = words[0];
  const second = word.slice(1).match(/[bcdfgjklmnpqrstvwxz]/i)?.[0] ?? word[1] ?? '';
  return (word[0] + second).toUpperCase();
}

const AVATAR_COLORS = ['#1f2d4a', '#3f5d8f', '#5a77a8', '#2c64af', '#34507d', '#4d6a9c'];

/** A stable colour per user id. */
export function avatarColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
