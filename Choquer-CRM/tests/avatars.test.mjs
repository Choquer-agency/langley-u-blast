import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarIdFor } from "../shared/avatars.mjs";
import { createLead, updateLead } from "../server/leads.mjs";
import { memoryStorage } from "./helpers.mjs";
test("first 50 different people get distinct saved avatars; later leads reuse evenly", async () => {
  const storage = memoryStorage(),
    key = "avatars";
  const leads = [];
  for (let n = 0; n < 100; n++)
    leads.push(
      await createLead(storage, key, {
        name: "Person " + n,
        email: `person${n}@example.com`,
      }),
    );
  assert.equal(new Set(leads.slice(0, 50).map((l) => l.avatarId)).size, 50);
  for (let id = 1; id <= 50; id++)
    assert.equal(leads.filter((l) => l.avatarId === id).length, 2);
  const repeat = await createLead(storage, key, {
    name: "Different name",
    email: leads[0].email.toUpperCase(),
  });
  assert.equal(repeat.avatarId, leads[0].avatarId);
  const updated = await updateLead(
    storage,
    key,
    leads[0].id,
    { revision: 1, status: "contacted", notes: "Saved" },
    { label: "Test" },
  );
  assert.equal(avatarIdFor(updated), leads[0].avatarId);
});
test("legacy records keep the original five-avatar assignment", () => {
  assert.equal(avatarIdFor({ email: "preview12@example.com" }), 2);
  assert.equal(avatarIdFor({ email: " PREVIEW12@EXAMPLE.COM " }), 2);
  assert.equal(
    avatarIdFor({ email: "preview12@example.com", avatarId: 50 }),
    50,
  );
});

test("fictional demo portraits are unique and match the curated male/female groups", async () => {
  const { demoAvatarIds, names } = await import("../scripts/demo-data.mjs");
  const { readFile } = await import("node:fs/promises");
  const { prompts } = JSON.parse(await readFile(new URL("../assets/avatars/generation.json", import.meta.url), "utf8"));
  const genders = new Map(prompts.map(p => [Number(p.file.match(/avatar-(\d+)/)[1]), p.gender]));
  assert.equal(new Set(demoAvatarIds).size, 50);
  assert.equal(demoAvatarIds.length, names.length);
  demoAvatarIds.forEach((id, i) => assert.equal(genders.get(id), i < 25 ? "male" : "female"));
});

test("manual avatar choice persists, survives other edits, and validates choices", async () => {
  const storage = memoryStorage(), key = "manual-avatar";
  const lead = await createLead(storage, key, { name: "Test", email: "avatar-test@example.com" });
  const changed = await updateLead(storage, key, lead.id,
    { revision: lead.revision, status: lead.status, notes: lead.notes, avatarId: 50 }, { label: "Futur Labs" });
  assert.equal(changed.avatarId, 50);
  const saved = await updateLead(storage, key, lead.id,
    { revision: changed.revision, status: "contacted", notes: "Follow-up" }, { label: "Futur Labs" });
  assert.equal(saved.avatarId, 50);
  for (const avatarId of [0, 51, 1.5, "3"]) {
    await assert.rejects(updateLead(storage, key, lead.id,
      { revision: saved.revision, status: saved.status, notes: saved.notes, avatarId }, { label: "Test" }), { status: 400 });
  }
  const repeat = await createLead(storage, key, { name: "Test", email: lead.email });
  assert.equal(repeat.avatarId, 50);
});

test("recognized first names use varied illustrations across people and stay consistent for repeat emails", async () => {
  const { avatarGroups } = await import("../shared/avatar-options.mjs");
  const storage=memoryStorage(), key="name-style";
  const male=[], female=[];
  for (let n=0;n<25;n++) {
    male.push(await createLead(storage,key,{name:"Bryce test "+n,email:"male"+n+"@example.com"}));
    female.push(await createLead(storage,key,{name:"Sienna test "+n,email:"female"+n+"@example.com"}));
  }
  assert.equal(new Set(male.map(l=>l.avatarId)).size,25);
  assert.equal(new Set(female.map(l=>l.avatarId)).size,25);
  assert.ok(male.every(l=>avatarGroups.male.includes(l.avatarId)));
  assert.ok(female.every(l=>avatarGroups.female.includes(l.avatarId)));
  const repeated=await createLead(storage,key,{name:"Bryce again",email:male[0].email});
  assert.equal(repeated.avatarId,male[0].avatarId);
});
test("name hints use the first name only; ambiguous and unknown names remain mixed", async () => {
  const { illustrationStyleForName }=await import("../shared/avatar-style.mjs");
  assert.equal(illustrationStyleForName("Bryce test Ellen"),"male");
  assert.equal(illustrationStyleForName("Ellen test Anthony"),"female");
  for (const name of ["Alex Smith","Jordan Lee","Sam","Andrea","Unrecognized Name","Person 12"]) assert.equal(illustrationStyleForName(name),null);
});
