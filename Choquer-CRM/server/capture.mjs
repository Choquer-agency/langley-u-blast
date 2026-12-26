import { makeBlobStorage, tenantKey } from "./storage.mjs";
import { createLead, markNotification } from "./leads.mjs";
export async function captureContact(
  { name, email, message, submissionId },
  env = process.env,
) {
  return createLead(
    makeBlobStorage(env),
    tenantKey(env),
    { name, email, message },
    "Website",
    submissionId,
  );
}
export async function notificationResult(id, status, env = process.env) {
  return markNotification(makeBlobStorage(env), tenantKey(env), id, status);
}
