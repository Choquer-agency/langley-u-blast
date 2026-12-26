export function memoryStorage() {
  const records = new Map();
  const listeners = new Set();
  return {
    records,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async read(key) {
      const r = records.get(key);
      return r ? structuredClone(r) : null;
    },
    async write(key, data, etag) {
      const old = records.get(key);
      if ((old?.etag ?? null) !== etag)
        throw Object.assign(Error("Conflict"), { name: "Conflict" });
      records.set(key, {
        data: structuredClone(data),
        etag: String(Number(old?.etag || 0) + 1),
      });
      for (const listener of listeners) {
        try {
          listener(key);
        } catch {}
      }
    },
  };
}
export async function request(
  handler,
  {
    action = "session",
    method = "GET",
    body,
    cookie = "",
    origin = "https://hygrozyme.com",
    path = "/api/crm",
  } = {},
) {
  let text = "";
  const headers = {};
  const res = {
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(value = "") {
      text += value;
    },
  };
  await handler(
    {
      url: path + (path.includes("?") ? "&" : "?") + "action=" + action,
      method,
      body,
      headers: { cookie, origin, "x-forwarded-for": "192.0.2.1" },
    },
    res,
  );
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.statusCode, headers, data };
}
