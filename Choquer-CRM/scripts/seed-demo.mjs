import { names, questions } from "./demo-data.mjs";
import assert from "node:assert/strict";
if (!process.argv[2]) throw Error("Pass the target website URL explicitly.");
const base = new URL(process.argv[2]).origin;
const password = process.env.CRM_DEMO_PASSWORD;
if (!password)
  throw Error("Set CRM_DEMO_PASSWORD for the Choquer account before running.");
let cookie;
async function request(action, options = {}) {
  const response = await fetch(base + "/api/crm?action=" + action, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      ...(cookie ? { Cookie: cookie } : {}),
      ...options.headers,
    },
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(Error(data.error || "CRM request failed"), {
      status: response.status,
    });
  return { data, response };
}
async function list() {
  return (await request("leads")).data.leads;
}
const login = await request("login", {
  method: "POST",
  body: JSON.stringify({ account: "choquer", password }),
});
cookie = login.response.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "Sign-in did not return a session.");
try {
  const before = await list();
  const originalIds = new Set(
    before
      .filter((l) => !/^demo-lead-\d{3}@example\.com$/.test(l.email))
      .map((l) => l.id),
  );
  let leads = before,
    created = 0;
  for (let n = 0; n < names.length; n++) {
    const email = `demo-lead-${String(n + 1).padStart(3, "0")}@example.com`;
    let lead = leads.find((l) => l.email === email);
    if (!lead) {
      const [topic, message] = questions[n % questions.length];
      const body = {
        name: "Demo · " + names[n],
        email,
        phone: n % 4 ? `(604) 555-${String(100 + n).padStart(4, "0")}` : "",
        message: `DEMO DATA — fictional enquiry for preview only.\n\nTopic: ${topic}\n${message}`,
      };
      try {
        lead = (
          await request("leads", { method: "POST", body: JSON.stringify(body) })
        ).data.lead;
        created++;
      } catch (error) {
        leads = await list();
        lead = leads.find((l) => l.email === email);
        if (!lead) throw error;
      }
      leads.push(lead);
    }
    const status = n % 5 < 2 ? "new" : n % 5 < 4 ? "contacted" : "closed";
    const detail =
      status === "new"
        ? "Ready for an initial response."
        : status === "contacted"
          ? "Sample follow-up completed. Waiting for a reply."
          : "Sample enquiry resolved; no further follow-up required.";
    const notes = `Demo lead — fictional data added for CRM preview. No email has been sent.\n${detail}`;
    if (lead.status !== status || lead.notes !== notes)
      await request("lead", {
        method: "PATCH",
        body: JSON.stringify({
          id: lead.id,
          revision: lead.revision,
          status,
          notes,
        }),
      });
    if ((n + 1) % 10 === 0) console.log(`Prepared ${n + 1}/50 demo leads.`);
  }
  const after = await list();
  const demo = after.filter((l) =>
    /^demo-lead-\d{3}@example\.com$/.test(l.email),
  );
  assert.equal(demo.length, 50);
  assert.ok(
    [...originalIds].every((id) => after.some((l) => l.id === id)),
    "Existing lead records must be preserved.",
  );
  console.log(
    JSON.stringify({
      created,
      demoLeads: demo.length,
      totalLeads: after.length,
      uniqueDemoAvatars: new Set(demo.map((l) => l.avatarId)).size,
      statuses: Object.fromEntries(
        ["new", "contacted", "closed"].map((s) => [
          s,
          demo.filter((l) => l.status === s).length,
        ]),
      ),
      originalLeadsPreserved: true,
    }),
  );
} finally {
  await request("logout", { method: "POST" }).catch(() => {});
}
