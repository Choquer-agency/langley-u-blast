export const EVENT_NAME = "MJBizCon";
export const EVENT_SLUG = "mjbizcon";
export const representativeSlug = name => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function validateEventSubmission(input, salesPeople) {
  const invalid = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (!input || typeof input !== "object" || Array.isArray(input) || input.website) invalid("Please check the form and try again.");
  const text = (key, max, required = false) => {
    const value = typeof input[key] === "string" ? input[key].trim() : "";
    if ((required && !value) || value.length > max || (key !== "inquiry" && /[\r\n]/.test(value))) invalid("Please enter valid contact details.");
    return value;
  };
  const name = text("name", 400, true), email = text("email", 254, true), phone = text("phone", 80, true);
  if (!/^\S+@\S+\.\S+$/.test(email)) invalid("Please enter a valid email address.");
  const country = text("country", 100, true), stateProvince = text("stateProvince", 100);
  const businessType = text("businessType", 20, true);
  if (!["Store", "Cultivator", "Other"].includes(businessType)) invalid("Please choose Store, Cultivator or Other.");
  const businessDetails = businessType === "Other" ? text("businessDetails", 300, true) : "";
  const inquiry = text("inquiry", 2000);
  const rep = text("rep", 100);
  const salesPerson = rep ? salesPeople.find(person => person !== "Website" && representativeSlug(person) === rep) : "Website";
  if (!salesPerson) invalid("This contact link is not recognized. Please ask our team for a new QR code.");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.submissionId || "")) invalid("Please refresh the page and try again.");
  return { name, email, phone, message: inquiry, salesPerson, submissionId: input.submissionId,
    eventDetails: { eventName: EVENT_NAME, country, stateProvince, businessType, businessDetails } };
}
