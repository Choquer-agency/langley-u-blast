export function salesPeopleFor(env = process.env) {
  const names = String(env.CRM_SALES_PEOPLE || "Website")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(["Website", ...names])]
    .filter((s) => s.length <= 80)
    .slice(0, 30);
}
export function salesPersonFor(lead) {
  return lead.salesPerson ?? (lead.source === "Website" ? "Website" : "");
}
export function validateSalesPerson(value, allowed) {
  if (typeof value !== "string" || (value !== "" && !allowed.includes(value))) {
    throw Object.assign(Error("Choose a valid sales person."), { status: 400 });
  }
  return value;
}
