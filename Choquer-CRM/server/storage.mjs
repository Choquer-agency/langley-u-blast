import { get, put } from "@vercel/blob";
export function makeBlobStorage(env = process.env, sdk = { get, put }) {
  const options = {
    access: "private",
    ...(env.CRM_BLOB_STORE_ID ? { storeId: env.CRM_BLOB_STORE_ID } : {}),
    ...(env.BLOB_READ_WRITE_TOKEN ? { token: env.BLOB_READ_WRITE_TOKEN } : {}),
  };
  return {
    async read(key) {
      // Compressed HTTP responses may return weak ETags, which cannot be
      // used for conditional writes. Request the original representation.
      const result = await sdk.get(key, {
        ...options,
        useCache: false,
        headers: { "Accept-Encoding": "identity" },
      });
      if (!result) return null;
      return {
        data: await new Response(result.stream).json(),
        etag: result.blob.etag,
      };
    },
    async write(key, data, etag) {
      await sdk.put(key, JSON.stringify(data), {
        ...options,
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ...(etag ? { ifMatch: etag } : {}),
        cacheControlMaxAge: 60,
      });
    },
  };
}
export function tenantKey(env = process.env) {
  const name = env.CRM_TENANT;
  if (!name || !/^[a-z0-9-]{1,64}$/.test(name))
    throw Error("CRM tenant is not configured");
  return `choquer-crm/${name}/leads.json`;
}
