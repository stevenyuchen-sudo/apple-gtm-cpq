// Exports CPQ price rules and their conditions, lookup queries and actions from an
// org to data/rules/ as sObject Collections upsert bodies for load-rules.mjs.
// Only rules with an AGTM_External_Id__c are exported, and every child record must
// have one too: set them in the org first (they are the keys reloads match on).
//
// Usage: node scripts/export-rules.mjs [org alias]   (defaults to the project's target org)
//
// Children reference their rule by external ID, not record Id, so the files load
// into any org. Lookups to other records (rule product, summary variables,
// configuration attributes) aren't supported yet; the export stops if one is set.

import { mkdirSync, writeFileSync } from "node:fs";
import { query } from "./lib/salesforce.mjs";

const FIELDS = {
  SBQQ__PriceRule__c: [
    "Name",
    "SBQQ__Active__c",
    "SBQQ__EvaluationOrder__c",
    "SBQQ__EvaluationEvent__c",
    "SBQQ__ConfiguratorEvaluationEvent__c",
    "SBQQ__TargetObject__c",
    "SBQQ__ConditionsMet__c",
    "SBQQ__AdvancedCondition__c",
    "SBQQ__LookupObject__c"
  ],
  SBQQ__PriceCondition__c: [
    "SBQQ__Index__c",
    "SBQQ__Object__c",
    "SBQQ__Field__c",
    "SBQQ__TestedFormula__c",
    "SBQQ__Operator__c",
    "SBQQ__FilterType__c",
    "SBQQ__Value__c",
    "SBQQ__FilterFormula__c"
  ],
  SBQQ__LookupQuery__c: [
    "SBQQ__MatchType__c",
    "SBQQ__TestedObject__c",
    "SBQQ__TestedField__c",
    "SBQQ__Operator__c",
    "SBQQ__LookupField__c",
    "SBQQ__TestedValue__c"
  ],
  SBQQ__PriceAction__c: [
    "SBQQ__Order__c",
    "SBQQ__TargetObject__c",
    "SBQQ__Field__c",
    "SBQQ__Value__c",
    "SBQQ__ValueField__c",
    "SBQQ__SourceLookupField__c",
    "SBQQ__Formula__c"
  ]
};
const UNSUPPORTED = {
  SBQQ__PriceRule__c: ["SBQQ__Product__c"],
  SBQQ__PriceCondition__c: [
    "SBQQ__TestedVariable__c",
    "SBQQ__FilterVariable__c"
  ],
  SBQQ__LookupQuery__c: ["SBQQ__TestedConfigurationAttribute__c"],
  SBQQ__PriceAction__c: ["SBQQ__SourceVariable__c"]
};
// Child object -> [parent lookup field, file name]
const CHILDREN = {
  SBQQ__PriceCondition__c: ["SBQQ__Rule__c", "price-conditions.json"],
  SBQQ__LookupQuery__c: ["SBQQ__PriceRule2__c", "lookup-queries.json"],
  SBQQ__PriceAction__c: ["SBQQ__Rule__c", "price-actions.json"]
};

function fetch(sobject, extra, where, orderBy) {
  const fields = [
    "AGTM_External_Id__c",
    ...FIELDS[sobject],
    ...UNSUPPORTED[sobject],
    ...extra
  ];
  return query(
    `SELECT ${fields.join(", ")} FROM ${sobject} WHERE ${where} ORDER BY ${orderBy}`
  );
}

function toRecord(sobject, row, parent) {
  for (const f of UNSUPPORTED[sobject])
    if (row[f])
      throw new Error(
        `${sobject} ${row.AGTM_External_Id__c}: ${f} is set, which export-rules.mjs doesn't support yet`
      );
  const record = {
    attributes: { type: sobject },
    AGTM_External_Id__c: row.AGTM_External_Id__c
  };
  if (parent) record[parent.field.replace(/__c$/, "__r")] = parent.ref;
  for (const f of FIELDS[sobject]) record[f] = row[f] ?? null;
  return record;
}

function write(file, records) {
  writeFileSync(
    `data/rules/${file}`,
    JSON.stringify({ allOrNone: true, records }, null, 2) + "\n"
  );
  console.log(`  ${file}: ${records.length} records`);
}

const rules = fetch(
  "SBQQ__PriceRule__c",
  [],
  "AGTM_External_Id__c != null",
  "SBQQ__EvaluationOrder__c, AGTM_External_Id__c"
);
if (!rules.length)
  throw new Error("No price rules with an AGTM_External_Id__c");
mkdirSync("data/rules", { recursive: true });
write(
  "price-rules.json",
  rules.map((r) => toRecord("SBQQ__PriceRule__c", r))
);

for (const [sobject, [parentField, file]] of Object.entries(CHILDREN)) {
  const rel = parentField.replace(/__c$/, "__r");
  const rows = fetch(
    sobject,
    [`${rel}.AGTM_External_Id__c`],
    `${rel}.AGTM_External_Id__c != null`,
    `${rel}.AGTM_External_Id__c, AGTM_External_Id__c`
  );
  const missing = rows.filter((r) => !r.AGTM_External_Id__c);
  if (missing.length)
    throw new Error(
      `${sobject}: ${missing.length} records under exported rules have no AGTM_External_Id__c`
    );
  write(
    file,
    rows.map((r) =>
      toRecord(sobject, r, {
        field: parentField,
        ref: { AGTM_External_Id__c: r[rel].AGTM_External_Id__c }
      })
    )
  );
}
