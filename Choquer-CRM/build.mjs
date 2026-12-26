import { build as viteBuild } from "vite";
import { build as bundle } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(
  root,
  process.argv[2] || "../.vercel/v4-review/.vercel/output",
);
await viteBuild({
  root,
  configFile: false,
  base: "/admin-assets/",
  build: {
    outDir: path.join(root, ".build/ui"),
    emptyOutDir: true,
    assetsDir: "assets",
    rollupOptions: { input: { admin: path.join(root, "index.html"), event: path.join(root, "event.html") } },
  },
});
const html = fs.readFileSync(path.join(root, ".build/ui/index.html"), "utf8");
fs.writeFileSync(
  path.join(root, ".build/page.mjs"),
  "export const page=" + JSON.stringify(html) + ";\n",
);
fs.rmSync(path.join(output, "static/admin-assets"), {
  recursive: true,
  force: true,
});
fs.cpSync(
  path.join(root, ".build/ui/assets"),
  path.join(output, "static/admin-assets/assets"),
  { recursive: true },
);
fs.mkdirSync(path.join(output, "static/mjbizcon"), { recursive: true });
fs.copyFileSync(path.join(root, ".build/ui/event.html"), path.join(output, "static/mjbizcon/index.html"));
const launchDownloads = path.resolve(root, "../deliverables/mjbizcon/launch-downloads");
if (fs.existsSync(launchDownloads)) {
  fs.cpSync(launchDownloads, path.join(output, "static/mjbizcon/qr-codes"), { recursive: true });
}
async function func(entry, location) {
  const dir = path.join(output, "functions", location + ".func");
  fs.mkdirSync(dir, { recursive: true });
  await bundle({
    entryPoints: [entry],
    outfile: path.join(dir, "index.mjs"),
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node24",
    banner: {
      js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
    },
  });
  fs.writeFileSync(
    path.join(dir, ".vc-config.json"),
    JSON.stringify({
      runtime: "nodejs24.x",
      handler: "index.mjs",
      launcherType: "Nodejs",
      maxDuration: 30,
    }),
  );
}
await func(path.join(root, "server/api.mjs"), "api/crm");
await func(path.resolve(root, "../api/contact.mjs"), "api/contact");
await func(path.resolve(root, "../api/event.mjs"), "api/event");
const config = path.join(output, "config.json");
const data = JSON.parse(fs.readFileSync(config));
data.routes = data.routes.filter(
  (r) => !r.src?.startsWith("/admin") && r.src !== "/api/crm" && r.src !== "/api/event" && r.src !== "/mjbizcon/?",
);
data.routes.unshift(
  { src: "/admin/crm(?:/.*)?", dest: "/api/crm?action=page&path=/admin/crm/" },
  { src: "/admin/?", dest: "/api/crm?action=page&path=/admin/" },
  { src: "/api/crm", dest: "/api/crm" },
  { src: "/api/event", dest: "/api/event" },
  { src: "/mjbizcon/?", dest: "/mjbizcon/index.html" },
);
fs.writeFileSync(config, JSON.stringify(data, null, 2) + "\n");
console.log(
  "CRM UI and protected server functions built into preserved website output.",
);
