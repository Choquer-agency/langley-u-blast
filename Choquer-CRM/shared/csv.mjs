import { salesPersonFor } from "./sales-people.mjs";
function cell(value) {
  let text = String(value ?? "");
  // Treat user-provided values as text in spreadsheet applications.
  if (/^[\s\uFEFF]*[=+@-]/u.test(text) || /^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function leadsCSV(leads) {
  const header = ["Name", "Email", "Phone", "Status", "Sales Person", "Received", "Country", "State/Province", "Business type", "Other details", "Event", "Original enquiry", "Internal notes", "Archived at"];
  const rows = leads.map(lead => [
    lead.name, lead.email, lead.phone, lead.status, salesPersonFor(lead), lead.createdAt,
    lead.country, lead.stateProvince, lead.businessType, lead.businessDetails, lead.eventName, lead.message,
    [lead.notes, ...(lead.noteHistory ?? []).map(note => `[${note.createdAt}] ${note.author}: ${note.text}`)].filter(Boolean).join("\n"),
    lead.archivedAt,
  ]);
  return "\uFEFF" + [header, ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
