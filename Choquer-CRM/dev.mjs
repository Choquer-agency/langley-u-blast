import http from "node:http";
import { networkInterfaces } from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { makeHandler } from "./server/handler.mjs";
import { hashPassword } from "./server/security.mjs";
import { createLead, updateLead } from "./server/leads.mjs";
import { names, questions, demoAvatarIds } from "./scripts/demo-data.mjs";
import { salesPeopleFor } from "./shared/sales-people.mjs";
import { createEventHandler } from "../api/event.mjs";
import { memoryStorage } from "./tests/helpers.mjs";
const root = path.dirname(fileURLToPath(import.meta.url));
const localConfig = path.join(root, ".env.local");
if (fs.existsSync(localConfig)) process.loadEnvFile(localConfig);
const storage = memoryStorage();
const env = {
  CRM_DEV: "true",
  CRM_ENABLED: "true",
  CRM_TENANT: "development",
  CRM_SESSION_SECRET:
    process.env.CRM_SESSION_SECRET ||
    "local-development-session-secret-not-for-production",
  CRM_ALLOWED_ORIGINS: [
    "http://localhost:5182",
    "http://127.0.0.1:5182",
    ...Object.values(networkInterfaces()).flat().filter(address => address.family === "IPv4" && !address.internal).map(address => `http://${address.address}:5182`),
  ].join(","),
  CRM_CLIENT_NAME: "Hygrozyme",
  CRM_SALES_PEOPLE: "Website,Amir,Ellen,Anthony",
  CRM_CLIENT_LOGO: "/assets/client-logo.png",
  CRM_CLIENT_WEBSITE: "https://hygrozyme.com",
  CRM_AUTH_USERS:
    process.env.CRM_AUTH_USERS ||
    JSON.stringify({
      choquer: {
        label: "Futur Labs",
        role: "owner",
        hash: await hashPassword("local-owner-test"),
      },
      client: {
        label: "Hygrozyme",
        role: "client",
        hash: await hashPassword("local-client-test"),
      },
    }),
};
for (let n = 0; n < names.length; n++) {
  const [topic, message] = questions[n % questions.length];
  const lead = await createLead(
    storage,
    "choquer-crm/development/leads.json",
    {
      salesPerson: salesPeopleFor(env)[n % 4],
      name: "Demo · " + names[n],
      email: `demo-lead-${String(n + 1).padStart(3, "0")}@example.com`,
      phone: n % 4 ? `(604) 555-${String(100 + n).padStart(4, "0")}` : "",
      message: `DEMO DATA — fictional enquiry for local preview only.\n\nTopic: ${topic}\n${message}`,
    },
    "Manual",
    undefined,
    salesPeopleFor(env),
  );
  const status = n % 5 < 2 ? "new" : n % 5 < 4 ? "contacted" : "closed";
  const detail =
    status === "new"
      ? "Ready for an initial response."
      : status === "contacted"
        ? "Sample follow-up completed. Waiting for a reply."
        : "Sample enquiry resolved; no further follow-up required.";
  await updateLead(
    storage,
    "choquer-crm/development/leads.json",
    lead.id,
    {
      revision: lead.revision,
      status,
      notes: `Local demo lead — fictional data. No email has been sent.\n${detail}`,
    },
    { label: "Futur Labs" },
  );
}
// Use the curated fixture portraits rather than random assignment in the preview.
const demoKey = "choquer-crm/development/leads.json";
const demoRecord = await storage.read(demoKey);
for (const lead of demoRecord.data.leads) {
  const index = names.indexOf(lead.name.replace(/^Demo · /, ""));
  if (index >= 0) lead.avatarId = demoAvatarIds[index];
}
await storage.write(demoKey, demoRecord.data, demoRecord.etag);
const vite = await createServer({
  root,
  configFile: false,
  server: { middlewareMode: true },
  appType: "custom",
});
const handler = makeHandler({
  storage,
  env,
  page: fs.readFileSync(path.join(root, "index.html"), "utf8"),
});
http
  .createServer(async (req, res) => {
    try {
      if (req.url.split("?")[0] === "/api/event") return await createEventHandler({ storage, env })(req, res);
      if (req.url.split("?")[0].replace(/\/$/, "") === "/mjbizcon") {
        if (!req.url.split("?")[0].endsWith("/")) {
          const url = new URL(req.url, "http://localhost");
          res.writeHead(302, { Location: "/mjbizcon/" + url.search }); return res.end();
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.end(await vite.transformIndexHtml("/event.html", fs.readFileSync(path.join(root, "event.html"), "utf8")));
      }
      if (req.url.startsWith("/api/crm")) return await handler(req, res);
      if (req.url.startsWith("/admin")) {
        const html = await vite.transformIndexHtml(
          req.url,
          fs.readFileSync(path.join(root, "index.html"), "utf8"),
        );
        return await makeHandler({ storage, env, page: html })(req, res);
      }
      if (req.url === "/client-logo.png") {
        res.setHeader("Content-Type", "image/png");
        return res.end(fs.readFileSync(path.join(root, "../assets/logo.png")));
      }
      vite.middlewares(req, res, () => {
        res.statusCode = 404;
        res.end("Not found");
      });
    } catch {
      res.statusCode = 500;
      res.end("Development request failed");
    }
  })
  .listen(5182, "0.0.0.0", () =>
    console.log("CRM development server: http://127.0.0.1:5182/admin/"),
  );
