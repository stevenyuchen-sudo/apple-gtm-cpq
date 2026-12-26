// Upserts the CPQ price rules in data/rules/ into an org, matching on
// AGTM_External_Id__c, so reloading never creates duplicates. Load the catalog
// first: the rules look up AGTM_Device_Price__c rows from data/catalog/.
//
// Usage: node scripts/load-rules.mjs [org alias]   (defaults to the project's target org)
//
// Price conditions and price actions sit on a master-detail to their rule that
// can't be reparented, so the parent can only be set on insert. Those two are
// loaded with upsertByQuery, which leaves the parent out of updates.

import { readFileSync } from "node:fs";
import { upsert, upsertByQuery } from "./lib/salesforce.mjs";

const read = (file) => JSON.parse(readFileSync(`data/rules/${file}`, "utf8"));
const fieldsExcept = (body, skip) =>
  Object.keys(body.records[0]).filter(
    (f) => !["attributes", "AGTM_External_Id__c", ...skip].includes(f)
  );

const conditions = read("price-conditions.json");
const actions = read("price-actions.json");

let failed = upsert("SBQQ__PriceRule__c", read("price-rules.json"));
if (!failed)
  failed = upsertByQuery(
    "SBQQ__PriceCondition__c",
    conditions,
    fieldsExcept(conditions, ["SBQQ__Rule__r"])
  );
if (!failed)
  failed = upsert("SBQQ__LookupQuery__c", read("lookup-queries.json"));
if (!failed)
  failed = upsertByQuery(
    "SBQQ__PriceAction__c",
    actions,
    fieldsExcept(actions, ["SBQQ__Rule__r"])
  );
process.exit(failed ? 1 : 0);
