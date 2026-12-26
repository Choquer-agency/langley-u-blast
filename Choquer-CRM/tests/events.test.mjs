import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createEventHandler, sendEventEmail } from "../../api/event.mjs";
import { validateEventSubmission } from "../shared/events.mjs";
import { memoryStorage, request } from "./helpers.mjs";
import { matchesFilters } from "../shared/filters.mjs";
import { buildSearchIndex, searchLeads } from "../shared/search.mjs";
import { leadsCSV } from "../shared/csv.mjs";

const env = { CRM_ENABLED: "true", CRM_TENANT: "event-test", CRM_ALLOWED_ORIGINS: "https://hygrozyme.com", CRM_SALES_PEOPLE: "Website,Amir,Ellen,Anthony", CRM_SESSION_SECRET: "test-event-rate-limit-secret-over-thirty-two-characters" };
const body = (rep = "amir") => ({ name: "Event Test", email: "event-test@example.com", phone: "+1 604 555 0100", country: "Canada", stateProvince: "BC", businessType: "Store", inquiry: "Please follow up", rep, submissionId: randomUUID() });
test("all three QR links save the right person, structured details, and one event note; repeats are idempotent", async () => {
  const storage = memoryStorage();
  let emails = 0;
  const handler = createEventHandler({ env, storage, deliver: async () => { emails++; } });
  for (const [rep, name] of [["amir","Amir"],["ellen","Ellen"],["anthony","Anthony"]]) {
    const input = body(rep);
    for (let n = 0; n < 2; n++) {
      const result = await request(handler, { method: "POST", body: input });
      assert.equal(result.status, 200);
      assert.deepEqual(result.data, { ok: true });
    }
    const saved = (await storage.read("choquer-crm/event-test/leads.json")).data.leads.find(lead => lead.salesPerson === name);
    assert.equal(saved.source, "Event");
    assert.equal(saved.eventName, "MJBizCon");
    assert.equal(saved.country, "Canada");
    assert.equal(saved.stateProvince, "BC");
    assert.equal(saved.phone, input.phone);
    assert.equal(saved.message, input.inquiry);
    assert.equal(saved.noteHistory.length, 1);
    assert.equal(saved.noteHistory[0].text, "MJBizCon");
    assert.equal(saved.notification, "sent");
    assert.ok(matchesFilters(saved, [{ type:"event", operator:"is", value:["MJBizCon"] }]));
    assert.ok(!matchesFilters(saved, [{ type:"event", operator:"is_not", value:["MJBizCon"] }]));
    assert.equal(searchLeads(buildSearchIndex([saved]), "MJBizCon").length, 1);
    assert.ok(leadsCSV([saved]).includes('"MJBizCon"'));
  }
  assert.equal((await storage.read("choquer-crm/event-test/leads.json")).data.leads.length, 3);
  assert.equal(emails, 3);
});
test("failed email never loses a saved event lead; storage failures do not show success", async () => {
  const storage = memoryStorage();
  const handler = createEventHandler({ env, storage, deliver: async () => { throw Error("Test failure"); } });
  const result = await request(handler, { method:"POST", body:body() });
  assert.equal(result.status, 200);
  assert.equal((await storage.read("choquer-crm/event-test/leads.json")).data.leads[0].notification, "failed");
  const unavailable = createEventHandler({ env, storage:{ read: async () => { throw Error("Storage down"); } } });
  assert.equal((await request(unavailable, { method:"POST", body:body() })).status, 503);
});
test("validation rejects missing details, spoofed reps, spam and invalid Other details", async () => {
  const people = ["Website", "Amir", "Ellen", "Anthony"];
  for (const patch of [{rep:"admin"}, {email:"bad"}, {phone:""}, {country:""}, {businessType:"bad"}, {businessType:"Other",businessDetails:""}, {website:"spam"}, {name:"Name\nInjected"}, {inquiry:"x".repeat(2001)}, {submissionId:"bad"}]) {
    assert.throws(() => validateEventSubmission({...body(),...patch},people), {status:400});
  }
  const other = validateEventSubmission({...body(),businessType:"Other",businessDetails:"Consultant"},people);
  assert.equal(other.eventDetails.businessDetails, "Consultant");
  assert.equal(validateEventSubmission({...body(),rep:""},people).salesPerson,"Website");
  const handler = createEventHandler({env,storage:memoryStorage()});
  assert.equal((await request(handler,{method:"POST",body:body(),origin:"https://untrusted.example"})).status,403);
  assert.equal((await request(handler,{method:"GET"})).status,405);
});
test("event endpoint limits spam submissions without requiring a CRM session", async () => {
  const handler = createEventHandler({env:{...env,CRM_DEV:"true"},storage:memoryStorage()});
  const input=body();
  for(let n=0;n<60;n++) assert.equal((await request(handler,{method:"POST",body:input})).status,200);
  assert.equal((await request(handler,{method:"POST",body:input})).status,429);
});
test("email uses the right inbox, attribution and an idempotency key", async () => {
  const before = global.fetch;
  let sent;
  try {
    global.fetch = async (url, request) => { sent={url,...request};return {ok:true,json:async()=>({id:"receipt-test"})}; };
    await sendEventEmail({name:"Test",email:"test@example.com",phone:"555",country:"Canada",stateProvince:"BC",salesPerson:"Ellen",businessType:"Other",businessDetails:"Consultant",message:"Follow up"}, {RESEND_API_KEY:"test-key",CONTACT_FROM:"Test <test@example.com>"},"test-submission");
    const data=JSON.parse(sent.body);
    assert.deepEqual(data.to,["info@hygrozyme.com"]);
    assert.equal(data.reply_to,"test@example.com");
    assert.ok(data.subject.includes("MJBizCon") && data.subject.includes("Ellen"));
    assert.ok(data.text.includes("Consultant"));
    assert.equal(sent.headers["Idempotency-Key"],"mjbizcon-test-submission");
  } finally { global.fetch=before; }
});
