import { test } from "node:test";
import assert from "node:assert/strict";
import { createContactHandler } from "../../api/contact.mjs";
import { createLead, markNotification } from "../server/leads.mjs";
import { memoryStorage, request } from "./helpers.mjs";
test("website enquiries are saved even if notification delivery fails; retries do not duplicate", async () => {
  const storage = memoryStorage(),
    key = "bridge";
  const original = {
    enabled: process.env.CRM_ENABLED,
    key: process.env.RESEND_API_KEY,
    from: process.env.CONTACT_FROM,
    fetch: global.fetch,
  };
  try {
    process.env.CRM_ENABLED = "true";
    process.env.RESEND_API_KEY = "test-provider";
    process.env.CONTACT_FROM = "Test <noreply@example.com>";
    global.fetch = async () => ({ ok: false });
    const handler = createContactHandler({
      capture: ({ name, email, message, submissionId }) =>
        createLead(
          storage,
          key,
          { name, email, message },
          "Website",
          submissionId,
        ),
      notify: (id, status) => markNotification(storage, key, id, status),
    });
    const body = {
      "your-name": "Form Test",
      "your-email": "form@example.com",
      "your-message": "Please contact me",
      "submission-id": "11111111-1111-4111-8111-111111111111",
    };
    for (let i = 0; i < 2; i++) {
      const r = await request(handler, { method: "POST", body });
      assert.equal(r.status, 200);
      assert.equal(r.data.ok, true);
    }
    const leads = (await storage.read(key)).data.leads;
    assert.equal(leads.length, 1);
    assert.equal(leads[0].source, "Website");
    assert.equal(leads[0].notification, "failed");
    assert.equal(leads[0].message, "Please contact me");
    const unavailable = createContactHandler({
      capture: async () => {
        throw Error("Storage unavailable");
      },
    });
    assert.equal(
      (await request(unavailable, { method: "POST", body })).status,
      503,
    );
  } finally {
    for (const [key, value] of [
      ["CRM_ENABLED", original.enabled],
      ["RESEND_API_KEY", original.key],
      ["CONTACT_FROM", original.from],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    global.fetch = original.fetch;
  }
});
