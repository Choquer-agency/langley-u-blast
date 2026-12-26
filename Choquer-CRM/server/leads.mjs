import { randomUUID } from "node:crypto";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { AVATAR_COUNT, assignAvatar } from "../shared/avatars.mjs";
import {
  salesPeopleFor,
  validateSalesPerson,
} from "../shared/sales-people.mjs";
export const STATUSES = ["new", "contacted", "closed"];
const error = (message, status = 400) =>
  Object.assign(Error(message), { status });
export function validateLead(data) {
  const name = String(data.name || "").trim(),
    email = String(data.email || "").trim(),
    phone = String(data.phone || "").trim(),
    message = String(data.message || "").trim();
  if (!name || name.length > 400 || /[\r\n]/.test(name))
    throw error("Enter a name (up to 400 characters).");
  if (
    !/^\S+@\S+\.\S+$/.test(email) ||
    email.length > 254 ||
    /[\r\n]/.test(email)
  )
    throw error("Enter a valid email address.");
  if (phone.length > 80 || message.length > 2000)
    throw error("Phone or message is too long.");
  return { name, email, phone, message };
}
export function isConflict(e) {
  return (
    e instanceof BlobPreconditionFailedError ||
    e.status === 409 ||
    [
      "BlobPreconditionFailedError",
      "BlobAlreadyExistsError",
      "Conflict",
    ].includes(e.name)
  );
}
export async function mutate(storage, key, fn) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const old = await storage.read(key);
    const data = structuredClone(old?.data ?? { leads: [] });
    const result = fn(data);
    try {
      await storage.write(key, data, old?.etag ?? null);
      return result;
    } catch (e) {
      if (!isConflict(e)) throw e;
    }
  }
  throw error("Another update is in progress. Please try again.", 409);
}
export async function createLead(
  storage,
  key,
  input,
  source = "Manual",
  submissionId,
  salesPeople = salesPeopleFor(),
  eventDetails,
) {
  const valid = validateLead(input);
  const salesPerson =
    source === "Website"
      ? "Website"
      : validateSalesPerson(input.salesPerson ?? "", salesPeople);
  const id =
    submissionId && /^[0-9a-f-]{36}$/i.test(submissionId)
      ? submissionId
      : randomUUID();
  return mutate(storage, key, (data) => {
    const previous = data.leads.find((l) => l.id === id);
    if (previous) return previous;
    const now = new Date().toISOString();
    const lead = {
      id,
      ...valid,
      avatarId: assignAvatar(data.leads, valid.email, id, valid.name),
      source,
      salesPerson,
      status: "new",
      notes: "",
      createdAt: now,
      updatedAt: now,
      revision: 1,
      notification: source === "Website" ? "pending" : "not-required",
    };
    if (eventDetails) {
      Object.assign(lead, eventDetails);
      lead.noteHistory = [{ id: randomUUID(), text: eventDetails.eventName, author: "Event form", createdAt: now }];
    }
    data.leads.unshift(lead);
    return lead;
  });
}
export async function updateLead(
  storage,
  key,
  id,
  patch,
  user,
  salesPeople = salesPeopleFor(),
) {
  return mutate(storage, key, (data) => {
    const lead = data.leads.find((l) => l.id === id);
    if (!lead) throw error("Lead not found.", 404);
    if (patch.revision !== lead.revision)
      throw error(
        "This lead changed in another session. Reload before saving.",
        409,
      );
    if (
      !STATUSES.includes(patch.status) ||
      typeof patch.notes !== "string" ||
      patch.notes.length > 10000
    )
      throw error("Enter a valid status and notes (up to 10,000 characters).");
    if (patch.archived !== undefined) {
      if (typeof patch.archived !== "boolean") throw error("Invalid archive choice.");
      if (patch.archived && !lead.archivedAt) {
        lead.archivedAt = new Date().toISOString();
        lead.archivedBy = user.label;
      } else if (!patch.archived) {
        delete lead.archivedAt;
        delete lead.archivedBy;
      }
    }
    if (patch.avatarId !== undefined) {
      if (!Number.isInteger(patch.avatarId) || patch.avatarId < 1 || patch.avatarId > AVATAR_COUNT)
        throw error("Choose a valid avatar.");
      lead.avatarId = patch.avatarId;
      lead.avatarAssignment = "manual";
    }
    if (patch.salesPerson !== undefined)
      lead.salesPerson = validateSalesPerson(patch.salesPerson, salesPeople);
    lead.status = patch.status;
    lead.notes = patch.notes;
    lead.updatedAt = new Date().toISOString();
    lead.updatedBy = user.label;
    lead.revision++;
    return lead;
  });
}
export async function markNotification(storage, key, id, status) {
  return mutate(storage, key, (data) => {
    const lead = data.leads.find((l) => l.id === id);
    if (lead) lead.notification = status;
    return lead;
  });
}

// Append-only notes use a request ID so retries never duplicate a message.
export async function appendNote(storage, key, id, input, user) {
  const text = String(input.text ?? "").trim();
  if (!text || text.length > 10000)
    throw error("Enter a note (up to 10,000 characters).");
  if (!/^[0-9a-f-]{36}$/i.test(input.noteId ?? ""))
    throw error("Invalid note request.");
  return mutate(storage, key, data => {
    const lead = data.leads.find(item => item.id === id);
    if (!lead) throw error("Lead not found.", 404);
    lead.noteHistory ??= [];
    if (lead.noteHistory.some(note => note.id === input.noteId)) return lead;
    const now = new Date().toISOString();
    lead.noteHistory.push({ id: input.noteId, text, author: user.label, createdAt: now });
    lead.updatedAt = now;
    lead.updatedBy = user.label;
    lead.revision++;
    return lead;
  });
}
