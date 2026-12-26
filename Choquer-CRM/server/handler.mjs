import { salesPeopleFor } from "../shared/sales-people.mjs";
import { createHmac } from "node:crypto";
import {
  verifyPassword,
  makeSession,
  readSession,
  sessionCookie,
  fromCookie,
  bodyJSON,
  permittedOrigin,
  privateHeaders,
} from "./security.mjs";
import { createLead, updateLead, appendNote, mutate } from "./leads.mjs";
import { tenantKey } from "./storage.mjs";
export function makeHandler({
  storage,
  page,
  env = process.env,
  now = () => Date.now(),
}) {
  return async (req, res) => {
    for (const [k, v] of Object.entries(privateHeaders)) res.setHeader(k, v);
    const send = (status, data) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(data));
    };
    const redirect = (location) => {
      res.statusCode = 303;
      res.setHeader("Location", location);
      res.end();
    };
    try {
      const url = new URL(req.url, "http://localhost"),
        action = url.searchParams.get("action") || "session",
        dev = env.CRM_DEV === "true";
      const salesPeople = salesPeopleFor(env);
      const users = JSON.parse(env.CRM_AUTH_USERS || "{}"),
        secret = env.CRM_SESSION_SECRET || "";
      const session = readSession(fromCookie(req, dev), users, secret, now());
      if (action === "page" || url.pathname.startsWith("/admin")) {
        if (!["GET", "HEAD"].includes(req.method))
          return send(405, { error: "Method not allowed." });
        const path = url.searchParams.get("path") || url.pathname;
        if (path.includes("/crm") && !session) return redirect("/admin/");
        if (!path.includes("/crm") && session) return redirect("/admin/crm/");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'".replace(
            "connect-src 'self';",
            dev
              ? "connect-src 'self' ws://localhost:24678 ws://127.0.0.1:24678;"
              : "connect-src 'self';",
          ),
        );
        res.statusCode = 200;
        return res.end(page);
      }
      if (!["GET", "POST", "PATCH"].includes(req.method))
        return send(405, { error: "Method not allowed." });
      if (req.method !== "GET" && !permittedOrigin(req, env))
        return send(403, { error: "Request origin not allowed." });
      if (action === "login" && req.method === "POST") {
        if (secret.length < 32 || !Object.keys(users).length)
          return send(503, { error: "Sign-in is not configured." });
        const data = await bodyJSON(req);
        let account = String(data.account || "");
        const ip = String(req.headers["x-forwarded-for"] || "local")
          .split(",")[0]
          .trim();
        const hash = createHmac("sha256", secret).update(ip).digest("hex");
        const key = `choquer-crm/${env.CRM_TENANT}/rate/${hash}.json`;
        const rate = await mutate(storage, key, (state) => {
          const current = now();
          if (!state.until || state.until < current) {
            state.until = current + 15 * 60 * 1000;
            state.attempts = 0;
          }
          state.attempts++;
          return { attempts: state.attempts, until: state.until };
        });
        if (rate.attempts > 10) {
          res.setHeader(
            "Retry-After",
            String(Math.ceil((rate.until - now()) / 1000)),
          );
          return send(429, {
            error: "Too many attempts. Please try again in 15 minutes.",
          });
        }
        let user;
        let valid = false;
        if (account) {
          user = Object.hasOwn(users, account) ? users[account] : null;
          valid = await verifyPassword(data.password, user?.hash || Object.values(users)[0].hash);
        } else {
          // Check every configured hash without an early return or exposing account names.
          const matches = [];
          for (const [key, candidate] of Object.entries(users)) {
            if (await verifyPassword(data.password, candidate.hash)) matches.push(key);
          }
          if (matches.length === 1) {
            account = matches[0];
            user = users[account];
            valid = true;
          }
        }
        if (!user || !valid)
          return send(401, { error: "The account or password is incorrect." });
        res.setHeader(
          "Set-Cookie",
          sessionCookie(makeSession(account, user, secret, now()), dev),
        );
        return send(200, { ok: true });
      }
      if (!session) return send(401, { error: "Please sign in." });
      if (action === "logout" && req.method === "POST") {
        res.setHeader("Set-Cookie", sessionCookie("", dev, 0));
        return send(200, { ok: true });
      }
      if (action === "session" && req.method === "GET")
        return send(200, {
          user: session,
          updates: storage.subscribe ? "events" : "poll",
          client: {
            salesPeople,
            name: env.CRM_CLIENT_NAME || "Client",
            logo: env.CRM_CLIENT_LOGO || "",
            website: env.CRM_CLIENT_WEBSITE || "/",
          },
        });
      const key = tenantKey(env);
      if (action === "events" && req.method === "GET" && storage.subscribe) {
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders?.();
        res.write("retry: 1000\nevent: ready\ndata: {}\n\n");
        const unsubscribe = storage.subscribe((changedKey) => {
          if (changedKey === key) res.write("event: leads\ndata: {}\n\n");
        });
        const heartbeat = setInterval(
          () => res.write(": keepalive\n\n"),
          15000,
        );
        heartbeat.unref?.();
        req.on("close", () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }
      if (action === "leads" && req.method === "GET") {
        const data = await storage.read(key);
        return send(200, { leads: data?.data?.leads || [] });
      }
      if (action === "leads" && req.method === "POST")
        return send(201, {
          lead: await createLead(
            storage,
            key,
            await bodyJSON(req),
            "Manual",
            undefined,
            salesPeople,
          ),
        });
      if (action === "note" && req.method === "POST") {
        const data = await bodyJSON(req, 65536);
        return send(200, { lead: await appendNote(storage, key, data.id, data, session) });
      }
      if (action === "lead" && req.method === "PATCH") {
        const data = await bodyJSON(req, 65536);
        return send(200, {
          lead: await updateLead(
            storage,
            key,
            data.id,
            data,
            session,
            salesPeople,
          ),
        });
      }
      return send(405, { error: "Method not allowed." });
    } catch (e) {
      if (e instanceof SyntaxError)
        return send(400, { error: "Invalid request." });
      return send(e.status || 503, {
        error: e.status
          ? e.message
          : "The CRM is temporarily unavailable. Please try again.",
      });
    }
  };
}
