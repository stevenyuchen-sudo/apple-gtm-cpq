// Upserts the CPQ price rules, summary variables and product rules in data/rules/
// into an org, matching on AGTM_External_Id__c, so reloading never creates
// duplicates. Load the catalog first: price rules look up AGTM_Device_Price__c
// rows and product rules point at products from data/catalog/.
//
// Usage: node scripts/load-rules.mjs [org alias]   (defaults to the project's target org)
//
// Conditions, actions and configuration rules sit on a master-detail to their rule
// that can't be reparented, so the parent can only be set on insert. Those are
// loaded with upsertByQuery, which leaves the parent out of updates.
//
// A product rule that isn't active in the org yet is loaded inactive and activated
// last, once its conditions and actions exist, so a half-built rule never runs.

import { readFileSync } from "node:fs";
import { query, upsert, upsertByQuery } from "./lib/salesforce.mjs";

const read = (file) => JSON.parse(readFileSync(`data/rules/${file}`, "utf8"));
const fieldsExcept = (body, skip) =>
  [...new Set(body.records.flatMap(Object.keys))].filter(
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

const productRules = read("product-rules.json");
const activeInOrg = new Set(
  query(
    "SELECT AGTM_External_Id__c FROM SBQQ__ProductRule__c WHERE AGTM_External_Id__c != null AND SBQQ__Active__c = true"
  ).map((r) => r.AGTM_External_Id__c)
);
const activateLast = productRules.records.filter(
  (r) => !activeInOrg.has(r.AGTM_External_Id__c)
);
const loadChildren = (sobject, file, parent) => {
  const body = read(file);
  return upsertByQuery(sobject, body, fieldsExcept(body, [parent]));
};

if (!failed)
  failed = upsert("SBQQ__SummaryVariable__c", read("summary-variables.json"));
if (!failed)
  failed = upsert("SBQQ__ProductRule__c", {
    ...productRules,
    records: productRules.records.map((r) =>
      activateLast.includes(r) ? { ...r, SBQQ__Active__c: false } : r
    )
  });
if (!failed)
  failed = loadChildren(
    "SBQQ__ErrorCondition__c",
    "error-conditions.json",
    "SBQQ__Rule__r"
  );
if (!failed)
  failed = loadChildren(
    "SBQQ__ProductAction__c",
    "product-actions.json",
    "SBQQ__Rule__r"
  );
if (!failed)
  failed = loadChildren(
    "SBQQ__ConfigurationRule__c",
    "configuration-rules.json",
    "SBQQ__ProductRule__r"
  );
if (!failed && activateLast.length)
  failed = upsert("SBQQ__ProductRule__c", {
    ...productRules,
    records: activateLast
  });
process.exit(failed ? 1 : 0);
