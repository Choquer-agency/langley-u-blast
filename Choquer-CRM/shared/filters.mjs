import { salesPersonFor } from "./sales-people.mjs";
export function matchesFilters(lead, filters) {
  return filters.every((filter) => {
    if (!filter.value.length) return true;
    if (filter.type === "received") {
      const day = filter.value[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return true;
      const start = new Date(day + "T00:00:00"),
        end = new Date(start);
      end.setDate(end.getDate() + 1);
      const timestamp = new Date(lead.createdAt).getTime();
      if (filter.operator === "before") return timestamp < start.getTime();
      if (filter.operator === "after") return timestamp >= end.getTime();
      const inside = timestamp >= start.getTime() && timestamp < end.getTime();
      return filter.operator === "is_not" ? !inside : inside;
    }
    const value = filter.type === "status" ? lead.status : filter.type === "event" ? (lead.eventName || "") : salesPersonFor(lead);
    const included = filter.value.includes(value);
    return filter.operator === "is_not" ? !included : included;
  });
}
