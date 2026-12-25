# 002: Variant pricing table and price rules as data

Phase 1 step 5. Decided 2026-12-25.

## Device price rows point at the per-chip MacBook Pro products

**Choice.** The six MacBook Pro rows in `data/catalog/device-prices.json` reference the catalog's per-chip products (`MBP14-M5`, `MBP14-M5PRO`, `MBP14-M5MAX`, `MBP16-M5PRO`, `MBP16-M5MAX`). The playbook's step 5 table names them `MBP14` and `MBP16`, which don't exist in the catalog.

**Why.** The catalog sells each MacBook Pro chip as its own product, so each row still matches exactly one combination of Product, Chip, Memory and Storage. The row external IDs keep the playbook's names (for example `DP-MBP14-M5PRO-24-1TB`).

## Price rules live in `data/rules/` with external IDs on the managed rule objects

**Choice.** `AGTM_External_Id__c` (Text 80, unique, external ID) is added to `SBQQ__PriceRule__c`, `SBQQ__PriceCondition__c`, `SBQQ__LookupQuery__c` and `SBQQ__PriceAction__c`. `AGTM_Catalog_Admin` gets edit access to these fields. `scripts/export-rules.mjs` writes rules with these keys from the org to `data/rules/`, and `scripts/load-rules.mjs` upserts them back. Child records point at their rule by external ID, never by record Id.

**Alternative.** Leave rules as hand-built org records only, or load them by name.

**Why.** CPQ configuration is data, not metadata (see CLAUDE.md), and every loaded record needs a stable upsert key. Names aren't unique (the org's sample data has three rules called "Repeated Laptop List Price"), and record Ids differ between orgs.

**Key scheme.** `PR-<FAMILY>-VARIANT` for the rule, then `-COND-FAMILY`, `-LQ-<TESTED FIELD>` (for example `-LQ-CASE-SIZE`) and `-ACT-LIST-PRICE` for its children.

**What it affects later.**

- Conditions and actions sit on a master-detail to their rule that can't be reparented, so the loader sets the parent only on insert (`upsertByQuery`).
- The exporter doesn't yet support lookups to other records: rule Product, summary variables, configuration attributes. Extend it when a rule needs one; until then it stops rather than writing an org-specific Id.
- To change a rule, either edit the JSON and run the loader, or edit it in the org and run the exporter. Either way, commit the JSON.
