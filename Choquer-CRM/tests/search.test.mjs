import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSearchIndex, searchLeads } from "../shared/search.mjs";
import { names } from "../scripts/demo-data.mjs";
const leads = names.map((name, n) => ({
  id: String(n),
  name: "Demo · " + name,
  email: `demo-lead-${String(n + 1).padStart(3, "0")}@example.com`,
  phone: n % 4 ? `(604) 555-${String(100 + n).padStart(4, "0")}` : "",
  status: n % 2 ? "new" : "contacted",
  source: "Manual",
  salesPerson: n % 2 ? "Amir" : "Ellen",
  message: "A hydroponic product enquiry.",
  notes: "Follow-up about commercial irrigation.",
  createdAt: new Date(2026, 10, 24, 0, 0, n).toISOString(),
}));
const index = buildSearchIndex(leads);
test("ER produces the requested closest name matches, case insensitively", () => {
  assert.deepEqual(
    searchLeads(index, "ER")
      .slice(0, 3)
      .map((l) => l.name),
    ["Demo · Freya Baker", "Demo · Alice Parker", "Demo · Ivy Rogers"],
  );
  assert.deepEqual(
    searchLeads(index, "  er  ").map((l) => l.id),
    searchLeads(index, "ER").map((l) => l.id),
  );
});
test("phone numbers match with or without formatting and emails are searchable", () => {
  const matches = searchLeads(index, "555");
  assert.ok(matches.length > 3);
  assert.ok(matches.every((l) => l.phone.includes("555")));
  assert.equal(searchLeads(index, "6045550149")[0].name, "Demo · Sienna Wood");
  assert.equal(
    searchLeads(index, "(604) 555-0149")[0].name,
    "Demo · Sienna Wood",
  );
  assert.equal(
    searchLeads(index, "DEMO-LEAD-050@EXAMPLE.COM")[0].name,
    "Demo · Sienna Wood",
  );
});
test("multi-word search spans name and phone, and notes, status, source and sales person are searchable", () => {
  assert.equal(searchLeads(index, "Sienna 0149")[0].name, "Demo · Sienna Wood");
  for (const query of [
    "commercial",
    "irrigation",
    "contacted",
    "Manual",
    "Amir",
  ])
    assert.ok(searchLeads(index, query).length > 0);
});
test("close name typos work without making short fragments or unknown searches match everything", () => {
  assert.equal(searchLeads(index, "Freay")[0].name, "Demo · Freya Baker");
  assert.deepEqual(searchLeads(index, "zzqqnothing"), []);
  assert.equal(searchLeads(index, "").length, 50);
  assert.equal(searchLeads(index, "  ").length, 50);
});

test("Si only returns Sienna even when hidden enquiry text contains si", () => {
  const realistic = leads.map((lead) => ({
    ...lead,
    message: "Please advise on dosage and distributor availability.",
    notes: "Sample submission for the preview.",
  }));
  assert.deepEqual(searchLeads(buildSearchIndex(realistic), "si").map(l => l.name), ["Demo · Sienna Wood"]);
  assert.ok(searchLeads(buildSearchIndex(realistic), "distributor").length > 0);
});
