import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesFilters } from "../shared/filters.mjs";
import { salesPersonFor } from "../shared/sales-people.mjs";
const lead = {
  status: "new",
  salesPerson: "Amir",
  createdAt: new Date("2026-11-24T12:00:00").toISOString(),
};
const rule = (type, value, operator = "is") => ({
  id: type,
  type,
  operator,
  value,
});
test("stacked filters combine with AND while multi-value selections match any chosen value", () => {
  assert.equal(
    matchesFilters(lead, [
      rule("status", ["new", "contacted"]),
      rule("salesPerson", ["Amir", "Ellen"]),
    ]),
    true,
  );
  assert.equal(
    matchesFilters(lead, [
      rule("status", ["closed"]),
      rule("salesPerson", ["Amir"]),
    ]),
    false,
  );
  assert.equal(
    matchesFilters(lead, [rule("salesPerson", ["Ellen"], "is_not")]),
    true,
  );
  assert.equal(matchesFilters(lead, [rule("status", [])]), true);
  assert.equal(
    matchesFilters({ ...lead, salesPerson: "" }, [rule("salesPerson", [""])]),
    true,
  );
});
test("received dates use whole calendar days with correct before/after boundaries", () => {
  assert.equal(matchesFilters(lead, [rule("received", ["2026-11-24"])]), true);
  assert.equal(
    matchesFilters(lead, [rule("received", ["2026-11-25"], "before")]),
    true,
  );
  assert.equal(
    matchesFilters(lead, [rule("received", ["2026-11-24"], "before")]),
    false,
  );
  assert.equal(
    matchesFilters(lead, [rule("received", ["2026-11-23"], "after")]),
    true,
  );
  assert.equal(
    matchesFilters(lead, [rule("received", ["2026-11-24"], "after")]),
    false,
  );
  assert.equal(
    matchesFilters(lead, [rule("received", ["2026-11-24"], "is_not")]),
    false,
  );
});
test("legacy website enquiries retain the Website assignment while manual entries are unassigned", () => {
  assert.equal(salesPersonFor({ source: "Website" }), "Website");
  assert.equal(salesPersonFor({ source: "Manual" }), "");
});
