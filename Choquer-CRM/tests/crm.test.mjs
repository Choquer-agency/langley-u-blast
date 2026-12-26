import { test, before } from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  readSession,
  makeSession,
} from "../server/security.mjs";
import { makeHandler } from "../server/handler.mjs";
import { createLead, updateLead, markNotification } from "../server/leads.mjs";
import { memoryStorage, request } from "./helpers.mjs";
let users;
const secret = "test-session-secret-which-is-long-enough-123";
before(async () => {
  users = {
    choquer: {
      label: "Choquer",
      role: "owner",
      hash: await hashPassword("owner-test-only"),
    },
    client: {
      label: "Client",
      role: "client",
      hash: await hashPassword("client-test-only"),
    },
  };
});
function setup() {
  const storage = memoryStorage(),
    env = {
      CRM_TENANT: "test",
      CRM_ALLOWED_ORIGINS: "https://hygrozyme.com",
      CRM_SESSION_SECRET: secret,
      CRM_AUTH_USERS: JSON.stringify(users),
      CRM_CLIENT_NAME: "Test client",
    };
  return {
    storage,
    env,
    handler: makeHandler({
      storage,
      env,
      page: "<html>Private app shell</html>",
    }),
  };
}
async function login(
  handler,
  account = "client",
  password = "client-test-only",
) {
  const r = await request(handler, {
    action: "login",
    method: "POST",
    body: { account, password },
  });
  assert.equal(r.status, 200);
  return r.headers["set-cookie"].split(";")[0];
}
test("scrypt hashes are salted; invalid passwords and malformed hashes are rejected", async () => {
  assert.notEqual(await hashPassword("test"), await hashPassword("test"));
  assert.equal(await verifyPassword("wrong", users.client.hash), false);
  assert.equal(
    await verifyPassword("client-test-only", users.client.hash),
    true,
  );
  assert.equal(await verifyPassword("x", "garbage"), false);
});
test("admin pages and all lead data require a valid signed session", async () => {
  const { handler } = setup();
  assert.equal((await request(handler)).status, 401);
  assert.equal((await request(handler, { action: "leads" })).status, 401);
  const page = await request(handler, { path: "/admin/crm/", action: "page" });
  assert.equal(page.status, 303);
  assert.equal(page.headers.location, "/admin/");
  const loginPage = await request(handler, { path: "/admin/", action: "page" });
  assert.equal(loginPage.status, 200);
  assert.match(loginPage.headers["cache-control"], /no-store/);
  assert.equal(loginPage.headers["x-robots-tag"], "noindex, nofollow");
});
test("both accounts can authenticate; cookies are Secure, HttpOnly and SameSite; forged/expired/rotated sessions fail", async () => {
  const { handler } = setup();
  for (const [account, password] of [
    ["choquer", "owner-test-only"],
    ["client", "client-test-only"],
  ]) {
    const r = await request(handler, {
      action: "login",
      method: "POST",
      body: { account, password },
    });
    assert.equal(r.status, 200);
    assert.match(r.headers["set-cookie"], /Secure/);
    assert.match(r.headers["set-cookie"], /HttpOnly/);
    assert.match(r.headers["set-cookie"], /SameSite=Strict/);
    const cookie = r.headers["set-cookie"].split(";")[0];
    const response = await request(handler, { cookie });
    assert.equal(response.data.user.account, account);
    assert.equal(
      (await request(handler, { cookie: cookie + "forged" })).status,
      401,
    );
  }
  const token = makeSession("client", users.client, secret, 1000);
  assert.equal(readSession(token, users, secret, 1000 + 28800001), null);
  assert.equal(
    readSession(
      token,
      { ...users, client: { ...users.client, hash: "changed" } },
      secret,
      1000,
    ),
    null,
  );
});
test("invalid credentials, missing secrets, and cross-origin writes fail closed", async () => {
  const { handler, storage, env } = setup();
  assert.equal(
    (
      await request(handler, {
        action: "login",
        method: "POST",
        body: { account: "client", password: "wrong" },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await request(handler, {
        action: "login",
        method: "POST",
        origin: "https://attacker.example",
        body: {},
      })
    ).status,
    403,
  );
  const disabled = makeHandler({
    storage,
    page: "",
    env: { ...env, CRM_SESSION_SECRET: "" },
  });
  assert.equal(
    (await request(disabled, { action: "login", method: "POST", body: {} }))
      .status,
    503,
  );
  const cookie = await login(handler);
  assert.equal(
    (
      await request(handler, {
        action: "leads",
        method: "POST",
        origin: "https://attacker.example",
        cookie,
        body: {},
      })
    ).status,
    403,
  );
});
test("persistent rate limit applies across handler instances", async () => {
  const { handler, storage, env } = setup();
  for (let n = 0; n < 10; n++)
    assert.equal(
      (
        await request(handler, {
          action: "login",
          method: "POST",
          body: { account: "client", password: "wrong" },
        })
      ).status,
      401,
    );
  const another = makeHandler({ storage, env, page: "" });
  assert.equal(
    (
      await request(another, {
        action: "login",
        method: "POST",
        body: { account: "client", password: "client-test-only" },
      })
    ).status,
    429,
  );
});
test("create/list/update leads, preserve notes, reject stale edits, and clear cookie on logout", async () => {
  const { handler } = setup();
  const cookie = await login(handler);
  const added = await request(handler, {
    action: "leads",
    method: "POST",
    cookie,
    body: {
      name: "Test person",
      email: "test@example.com",
      message: "A question",
    },
  });
  assert.equal(added.status, 201);
  const lead = added.data.lead;
  const edited = await request(handler, {
    action: "lead",
    method: "PATCH",
    cookie,
    body: {
      id: lead.id,
      revision: 1,
      status: "contacted",
      notes: "Follow up tomorrow",
    },
  });
  assert.equal(edited.data.lead.notes, "Follow up tomorrow");
  assert.equal(edited.data.lead.revision, 2);
  assert.equal(
    (
      await request(handler, {
        action: "lead",
        method: "PATCH",
        cookie,
        body: { id: lead.id, revision: 1, status: "closed", notes: "stale" },
      })
    ).status,
    409,
  );
  const list = await request(handler, { action: "leads", cookie });
  assert.equal(list.data.leads.length, 1);
  assert.equal(list.data.leads[0].status, "contacted");
  const out = await request(handler, {
    action: "logout",
    method: "POST",
    cookie,
  });
  assert.match(out.headers["set-cookie"], /Max-Age=0/);
});
test("concurrent captures are not lost; retry IDs do not duplicate; delivery failures retain the lead", async () => {
  const storage = memoryStorage(),
    key = "leads";
  await Promise.all(
    Array.from({ length: 5 }, (_, n) =>
      createLead(
        storage,
        key,
        {
          name: "Lead " + n,
          email: `test${n}@example.com`,
          message: "Question",
        },
        "Website",
      ),
    ),
  );
  assert.equal((await storage.read(key)).data.leads.length, 5);
  const id = "11111111-1111-4111-8111-111111111111";
  const a = await createLead(
    storage,
    key,
    { name: "Idempotent", email: "test@example.com" },
    "Website",
    id,
  );
  await createLead(
    storage,
    key,
    { name: "Idempotent", email: "test@example.com" },
    "Website",
    id,
  );
  await markNotification(storage, key, a.id, "failed");
  assert.equal((await storage.read(key)).data.leads.length, 6);
  assert.equal(
    (await storage.read(key)).data.leads.find((l) => l.id === id).notification,
    "failed",
  );
  const other = await storage.read("other-tenant");
  assert.equal(other, null);
});
test("malformed and oversized submissions do not create leads", async () => {
  const { handler } = setup();
  const cookie = await login(handler);
  assert.equal(
    (
      await request(handler, {
        action: "leads",
        method: "POST",
        cookie,
        body: { name: "x", email: "not an email" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(handler, {
        action: "leads",
        method: "POST",
        cookie,
        body: { name: "x", email: "x@example.com", message: "x".repeat(2001) },
      })
    ).status,
    400,
  );
});
test("rewritten production login/dashboard paths preserve protection", async () => {
  const { handler } = setup();
  const publicPage = await request(handler, {
    path: "/api/crm?path=/admin/",
    action: "page",
  });
  assert.equal(publicPage.status, 200);
  const protectedPage = await request(handler, {
    path: "/api/crm?path=/admin/crm/",
    action: "page",
  });
  assert.equal(protectedPage.status, 303);
});
test("real Blob SDK conflicts are recognized even when their error name is generic", async () => {
  const { BlobPreconditionFailedError } = await import("@vercel/blob");
  const { isConflict } = await import("../server/leads.mjs");
  assert.equal(isConflict(new BlobPreconditionFailedError()), true);
  assert.equal(isConflict(new Error("Unrelated failure")), false);
});
test("authenticated event stream signals lead writes and unsubscribes on disconnect", async () => {
  const { EventEmitter } = await import("node:events");
  const { handler, storage } = setup();
  assert.equal((await request(handler, { action: "events" })).status, 401);
  const cookie = await login(handler);
  const req = new EventEmitter();
  Object.assign(req, {
    url: "/api/crm?action=events",
    method: "GET",
    headers: { cookie },
  });
  const frames = [],
    headers = {};
  const res = {
    setHeader(k, v) {
      headers[k] = v;
    },
    write(v) {
      frames.push(v);
    },
    flushHeaders() {},
    end() {},
  };
  await handler(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(headers["Content-Type"], "text/event-stream");
  await createLead(storage, "choquer-crm/test/leads.json", {
    name: "Realtime test",
    email: "live@example.com",
  });
  assert.ok(frames.some((frame) => frame.includes("event: leads")));
  const count = frames.length;
  req.emit("close");
  await createLead(storage, "choquer-crm/test/leads.json", {
    name: "After disconnect",
    email: "closed@example.com",
  });
  assert.equal(frames.length, count);
});
test("sales person configuration is exposed and validated on create and reassignment", async () => {
  const { handler, env } = setup();
  env.CRM_SALES_PEOPLE = "Website,Amir,Ellen,Anthony";
  const cookie = await login(handler);
  const session = await request(handler, { cookie });
  assert.deepEqual(session.data.client.salesPeople, [
    "Website",
    "Amir",
    "Ellen",
    "Anthony",
  ]);
  const body = {
    name: "Assigned lead",
    email: "assigned@example.com",
    salesPerson: "Amir",
  };
  const created = await request(handler, {
    action: "leads",
    method: "POST",
    cookie,
    body,
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.lead.salesPerson, "Amir");
  const changed = await request(handler, {
    action: "lead",
    method: "PATCH",
    cookie,
    body: {
      id: created.data.lead.id,
      revision: 1,
      status: "contacted",
      notes: "Follow up",
      salesPerson: "Ellen",
    },
  });
  assert.equal(changed.data.lead.salesPerson, "Ellen");
  const rejected = await request(handler, {
    action: "leads",
    method: "POST",
    cookie,
    body: { ...body, salesPerson: "Unknown" },
  });
  assert.equal(rejected.status, 400);
  const website = await createLead(
    memoryStorage(),
    "website",
    { ...body, salesPerson: "Amir" },
    "Website",
  );
  assert.equal(website.salesPerson, "Website");
});

test("password-only login resolves the correct account and rejects incorrect passwords", async () => {
  const { handler } = setup();
  for (const [password, role] of [["owner-test-only", "owner"], ["client-test-only", "client"]]) {
    const result = await request(handler, { action: "login", method: "POST", body: { password } });
    assert.equal(result.status, 200);
    const cookie = result.headers["set-cookie"].split(";")[0];
    const session = await request(handler, { action: "session", cookie });
    assert.equal(session.data.user.role, role);
  }
  const wrong = await request(handler, { action: "login", method: "POST", body: { password: "wrong-test-only" } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers["set-cookie"], undefined);
});
