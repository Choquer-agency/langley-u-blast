import { avatarGroups } from "./avatar-options.mjs";
import { illustrationStyleForName } from "./avatar-style.mjs";
export const AVATAR_COUNT = 50;
export function avatarHash(value) {
  let hash = 2166136261;
  for (const character of String(value).trim().toLowerCase()) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
// Records created before the 50-character library retain their original portrait.
export function avatarIdFor(lead) {
  return Number.isInteger(lead.avatarId) &&
    lead.avatarId >= 1 &&
    lead.avatarId <= AVATAR_COUNT
    ? lead.avatarId
    : (avatarHash(lead.email || lead.id) % 5) + 1;
}
export function assignAvatar(leads, email, seed, name = "") {
  const normalized = email.trim().toLowerCase();
  const manual = leads
    .filter(lead => lead.email.trim().toLowerCase() === normalized && lead.avatarAssignment === "manual")
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  if (manual) return avatarIdFor(manual);
  const previous = leads.find(lead => lead.email.trim().toLowerCase() === normalized);
  const style = illustrationStyleForName(name);
  if (previous) return avatarIdFor(previous);
  const pool = style ? avatarGroups[style] : Array.from({ length: AVATAR_COUNT }, (_, i) => i + 1);
  const usage = new Map(pool.map(id => [id, 0]));
  for (const lead of leads) {
    const id = avatarIdFor(lead);
    if (usage.has(id)) usage.set(id, usage.get(id) + 1);
  }
  const minimum = Math.min(...usage.values());
  const available = pool.filter(id => usage.get(id) === minimum);
  return available[avatarHash(seed) % available.length];
}
