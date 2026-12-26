import { salesPersonFor } from "./sales-people.mjs";
const fold = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const digits = (value) => String(value ?? "").replace(/\D/g, "");
function oneTypo(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const different = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) different.push(i);
    return (
      different.length === 1 ||
      (different.length === 2 &&
        different[1] === different[0] + 1 &&
        a[different[0]] === b[different[1]] &&
        a[different[1]] === b[different[0]])
    );
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0,
    j = 0,
    skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else if (skipped) return false;
    else {
      skipped = true;
      j++;
    }
  }
  return true;
}
export function buildSearchIndex(leads) {
  return leads.map((lead) => {
    const name = fold(lead.name).replace(/^demo\s*[·:-]\s*/, ""),
      email = fold(lead.email),
      phone = digits(lead.phone);
    const person = fold(salesPersonFor(lead));
    const date = new Date(lead.createdAt);
    const readableDate = Number.isNaN(date.getTime())
      ? ""
      : dateFormatter.format(date);
    return {
      lead,
      name,
      email,
      phone,
      person,
      words: name.split(/[^\p{L}\p{N}]+/u).filter(Boolean),
      other: fold(
        [
          lead.name,
          lead.phone,
          lead.message,
          lead.notes,
          ...(lead.noteHistory ?? []).map(note => note.text),
          lead.status,
          lead.source,
          lead.eventName,
          lead.country,
          lead.stateProvince,
          lead.businessType,
          lead.businessDetails,
          lead.createdAt,
          readableDate,
          person,
        ].join(" "),
      ),
    };
  });
}
function tokenScore(entry, token) {
  const numeric = /^[+\d().-]+$/.test(token) && /\d/.test(token);
  const number = numeric ? digits(token) : "";
  if (number && entry.phone === number) return 800;
  if (entry.words.includes(token)) return 650;
  if (entry.email === token) return 750;
  if (entry.words.some((word) => word.startsWith(token))) return 550;
  if (entry.name.includes(token)) return 450;
  if (entry.email.startsWith(token)) return 400;
  if (number && entry.phone.includes(number)) return 360;
  if (entry.email.includes(token)) return 300;
  // One- and two-character fragments only match the visible identity fields.
  // Hidden notes such as "sample" or "submission" should not fill suggestions.
  if (token.length < 3) return 0;
  if (entry.person === token) return 220;
  if (entry.other.includes(token)) return 100;
  // Short fragments and numbers stay literal. A single typo is tolerated in names.
  if (
    !numeric &&
    token.length >= 4 &&
    entry.words.some((word) => oneTypo(token, word))
  )
    return 50;
  return 0;
}
export function searchLeads(index, query) {
  const normalized = fold(query),
    tokens = normalized.split(/\s+/).filter(Boolean);
  if (!tokens.length) return index.map((entry) => entry.lead);
  const queryDigits = /^[+\d\s().-]+$/.test(normalized)
    ? digits(normalized)
    : "";
  return index
    .map((entry, order) => {
      const scores = tokens.map((token) => tokenScore(entry, token));
      if (scores.some((score) => score === 0)) return null;
      let score = scores.reduce((a, b) => a + b, 0);
      if (entry.name === normalized) score += 1500;
      else if (entry.name.includes(normalized)) score += 400;
      if (entry.email === normalized) score += 1500;
      if (queryDigits && entry.phone === queryDigits) score += 1500;
      return { lead: entry.lead, score, order };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        b.score - a.score ||
        String(b.lead.createdAt).localeCompare(String(a.lead.createdAt)) ||
        a.order - b.order,
    )
    .map((result) => result.lead);
}
