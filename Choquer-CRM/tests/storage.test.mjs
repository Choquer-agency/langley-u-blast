import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBlobStorage } from "../server/storage.mjs";
test("storage requests uncompressed reads so conditional writes use the strong version tag", async () => {
  const storage = makeBlobStorage(
    { CRM_BLOB_STORE_ID: "test-store", BLOB_READ_WRITE_TOKEN: "test-only" },
    {
      async get(key, options) {
        assert.equal(options.useCache, false);
        const identity = options.headers?.["Accept-Encoding"] === "identity";
        return {
          stream: new Response(JSON.stringify({ leads: [] })).body,
          blob: { etag: identity ? '"version-1"' : 'W/"version-1"' },
        };
      },
      async put(key, value, options) {
        assert.equal(options.ifMatch, '"version-1"');
        assert.equal(options.allowOverwrite, true);
        assert.equal(options.access, "private");
        assert.deepEqual(JSON.parse(value), { leads: [] });
      },
    },
  );
  const record = await storage.read("test/leads.json");
  await storage.write("test/leads.json", record.data, record.etag);
});
