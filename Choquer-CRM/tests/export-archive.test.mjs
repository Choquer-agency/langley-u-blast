import { test } from "node:test";
import assert from "node:assert/strict";
import { leadsCSV } from "../shared/csv.mjs";
import { createLead, updateLead } from "../server/leads.mjs";
import { memoryStorage } from "./helpers.mjs";
test("CSV preserves quotes, multiline notes, Unicode, and neutralizes spreadsheet formulas", () => {
  const result = leadsCSV([{ name: '=HYPERLINK("bad")', email: "a@example.com", phone: "+1 555", notes: 'Hello, "Amir"\nNext step: café', noteHistory: [{ createdAt: "2026-11-25T12:00:00Z", author: "Ellen", text: "Follow-up" }], status: "new" }]);
  assert.ok(result.startsWith("\uFEFF"));
  assert.ok(result.includes('\'=HYPERLINK(""bad"")'));
  assert.ok(result.includes("Hello, \"\"Amir\"\"\nNext step: café"));
  assert.ok(result.includes("Ellen: Follow-up"));
  assert.ok(result.includes("'+1 555"));
  assert.ok(leadsCSV([]).includes('"Name","Email"'));
});
test("archive and restore preserve the lead, notes and avatar and reject stale writes", async () => {
  const storage = memoryStorage(), key = "archive";
  const original = await createLead(storage, key, { name: "Test", email: "test@example.com", message: "An enquiry" });
  const patch = { status: original.status, notes: "Keep this note" };
  const archived = await updateLead(storage, key, original.id, { ...patch, revision: original.revision, archived: true }, { label: "Amir" });
  assert.ok(Number.isFinite(Date.parse(archived.archivedAt)));
  assert.equal(archived.archivedBy, "Amir");
  assert.equal(archived.message, original.message);
  assert.equal(archived.avatarId, original.avatarId);
  await assert.rejects(updateLead(storage, key, original.id, { ...patch, revision: original.revision, archived: false }, { label: "Ellen" }), { status: 409 });
  const restored = await updateLead(storage, key, original.id, { ...patch, revision: archived.revision, archived: false }, { label: "Ellen" });
  assert.equal(restored.archivedAt, undefined);
  assert.equal(restored.notes, patch.notes);
  assert.equal(restored.avatarId, original.avatarId);
});
