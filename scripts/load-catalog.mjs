// Upserts the catalog in data/catalog/ into an org, matching on AGTM_External_Id__c,
// so reloading never creates duplicates.
//
// Usage: node scripts/load-catalog.mjs [org alias]   (defaults to the project's target org)
//
// The JSON files are sObject Collections upsert bodies. Price book entries reference
// their product by external ID; the Standard Price Book Id differs per org, so it is
// looked up here and added to each entry before loading. Device prices (the
// variant pricing table the AGTM price rules look up) reference their product by
// external ID too. Bundles load last: features, then the options inside them, then
// the configuration attributes, whose record type Id also differs per org.

import { readFileSync } from "node:fs";
import { query, standardPricebookId, upsert } from "./lib/salesforce.mjs";

const standardId = standardPricebookId();
const products = JSON.parse(readFileSync("data/catalog/products.json", "utf8"));
const entries = JSON.parse(
  readFileSync("data/catalog/standard-pricebook-entries.json", "utf8")
);
const devicePrices = JSON.parse(
  readFileSync("data/catalog/device-prices.json", "utf8")
);
entries.records.forEach((r) => (r.Pricebook2Id = standardId));

const read = (file) => JSON.parse(readFileSync(`data/catalog/${file}`, "utf8"));
const features = read("product-features.json");
const options = read("product-options.json");
const attributes = read("configuration-attributes.json");
const attributeType = query(
  "SELECT Id FROM RecordType WHERE SobjectType = 'SBQQ__ConfigurationAttribute__c' AND DeveloperName = 'Configuration_Attribute'"
)[0]?.Id;
if (!attributeType)
  throw new Error("Configuration Attribute record type not found");
attributes.records.forEach((r) => (r.RecordTypeId = attributeType));

let failed = upsert("Product2", products);
if (!failed) failed = upsert("PricebookEntry", entries);
if (!failed) failed = upsert("AGTM_Device_Price__c", devicePrices);
if (!failed) failed = upsert("SBQQ__ProductFeature__c", features);
if (!failed) failed = upsert("SBQQ__ProductOption__c", options);
if (!failed) failed = upsert("SBQQ__ConfigurationAttribute__c", attributes);
process.exit(failed ? 1 : 0);
