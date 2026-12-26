import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appendNote, createLead, updateLead } from "../server/leads.mjs";
import { memoryStorage, request } from "./helpers.mjs";
import { makeHandler } from "../server/handler.mjs";
import { makeSession } from "../server/security.mjs";

test("notes append with server timestamps and authors; retries preserve history and status changes", async () => {
  const storage = memoryStorage(), key = "notes";
  const lead = await createLead(storage, key, { name: "Test", email: "test@example.com" });
  const first = { noteId: randomUUID(), text: "First follow-up" };
  const a = await appendNote(storage, key, lead.id, first, { label: "Amir" });
  const b = await appendNote(storage, key, lead.id, first, { label: "Amir" });
  assert.equal(a.revision, b.revision);
  const second = { noteId: randomUUID(), text: "Second follow-up" };
  await Promise.all([
    appendNote(storage, key, lead.id, second, { label: "Ellen" }),
    appendNote(storage, key, lead.id, { noteId: randomUUID(), text: "Third follow-up" }, { label: "Amir" }),
  ]);
  const saved = (await storage.read(key)).data.leads[0];
  assert.equal(saved.noteHistory.length, 3);
  assert.equal(saved.noteHistory[0].author, "Amir");
  assert.ok(saved.noteHistory.every(note => Number.isFinite(Date.parse(note.createdAt))));
  const changed = await updateLead(storage, key, lead.id, { revision: saved.revision, status: "closed", notes: saved.notes }, { label: "Test" });
  assert.deepEqual(changed.noteHistory, saved.noteHistory);
  await assert.rejects(appendNote(storage, key, lead.id, { noteId: randomUUID(), text: "  " }, { label: "Test" }), { status: 400 });
});
test("note endpoint requires authentication and rejects unapproved origins", async () => {
  const storage = memoryStorage(), secret = "test-notes-secret-longer-than-thirty-two-characters";
  const user = { label: "Ellen", role: "client", hash: "unused" };
  const env = { CRM_DEV: "true", CRM_TENANT: "test", CRM_SESSION_SECRET: secret, CRM_AUTH_USERS: JSON.stringify({ client: user }), CRM_ALLOWED_ORIGINS: "https://hygrozyme.com" };
  const handler = makeHandler({ storage, env, page: "" });
  const lead = await createLead(storage, "choquer-crm/test/leads.json", { name: "Test", email: "test@example.com" });
  const body = { id: lead.id, noteId: randomUUID(), text: "A saved note" };
  assert.equal((await request(handler, { action: "note", method: "POST", body })).status, 401);
  const { sessionCookie } = await import("../server/security.mjs");
  const signedCookie = sessionCookie(makeSession("client", user, secret), true).split(";")[0];
  assert.equal((await request(handler, { action: "note", method: "POST", body, cookie: signedCookie, origin: "https://unapproved.example" })).status, 403);
  const result = await request(handler, { action: "note", method: "POST", body, cookie: signedCookie });
  assert.equal(result.status, 200);
  assert.equal(result.data.lead.noteHistory[0].author, "Ellen");
});
