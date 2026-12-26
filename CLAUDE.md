# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Salesforce DX project for a B2B quote-to-cash demo: selling iPhone 18 Pro and Apple Watch Series 12 fleets to enterprises. It is built first on **Salesforce CPQ** (managed package, `SBQQ__` namespace), then rebuilt on **Revenue Cloud Advanced** to compare the two platforms. Independent demo, not affiliated with Apple; customers and some prices are fictional.

Demo customers (keep data consistent with these and with `data/demo/`): four fictional tech accounts, each with one "<Account> – Device Program" opportunity. Fabrial Systems (2,000 staff, Plano TX, enterprise software; holds the primary 36-month quote), Spanreed Networks (600 field technicians, Austin TX, fiber networks), Elantris Labs (150, New York NY, AI research lab; executive device program), Lightweaver Studios (300, Brooklyn NY, product design studio; Mac-heavy). The playbook (a Claude Doc) is the source of truth for demo data.

Roadmap phases (see README): 1) CPQ MVP: catalog, pricing table, bundle, rules, discount tiers, quote PDF; 2) approvals, guided selling, amendments, renewals; 3) MDQ ramp, QCP, AI deal desk, integration, scale test; 4) Revenue Cloud Advanced rebuild + migration map.

## Layout

- `force-app/` — the only package directory (no namespace, API version 67.0). Custom metadata: objects, fields, Apex, LWC.
- `data/` — CPQ configuration and demo records as JSON (CPQ config like price rules and products is data, not metadata, so it lives here and is loaded via scripts).
- `scripts/` — export, load and test scripts (`scripts/apex/*.apex` anonymous Apex, `scripts/soql/*.soql`).
- `docs/decisions/` — design decision log; record significant design choices here.
- `manifest/package.xml` — retrieve manifest.

## Org

Default target org alias is `apple-cpq` (set in `.sf/config.json`). The scratch def in `config/project-scratch-def.json` is the stock template and does not enable CPQ, so CPQ work targets the `apple-cpq` org rather than a fresh scratch org.

### Guardrails

- Only ever target `apple-cpq` (a dev org). Never deploy to, load data into, or run Apex against a production org or any other alias, even if one is authorized in the CLI.
- Before a real deploy, run the same deploy with `--dry-run` and fix every failure. Deploy only the paths you changed, not all of `force-app`, unless asked. Pick the test level by what the deploy contains, and use the same one for the dry run and the real deploy:
  - Metadata only (objects, fields, permission sets, value sets, field sets, layouts): `--test-level NoTestRun`.
  - Any Apex class or trigger: `--test-level RunSpecifiedTests --tests <TestClass> ...`, naming the test classes for the code you changed. If a change could affect other code (a shared handler, a trigger, a field that Apex reads), use `--test-level RunLocalTests` instead.
  - Before opening a pull request that touches Apex, run `sf apex run test --test-level RunLocalTests` and report the results, including any failures.
- Ask before anything destructive or hard to undo: deleting metadata or records, `destructiveChanges.xml`, renaming fields or external IDs that existing data matches on, or changing access on managed components. Change existing records in place by Id rather than delete-and-reload.
- After a deploy or data load, verify the result in the org (query or retrieve) and report what you checked.
- Every org change also lands in the repo (metadata in `force-app/`, records in `data/`). If something can only be done in the org, say so and record it in the commit message.

## Conventions

- **Names:** custom metadata uses the `AGTM_` prefix (fields `AGTM_Storage__c`, objects `AGTM_Device_Price__c`, permission sets `AGTM_Quoting_Base`). Twin fields that CPQ copies from Product Option to Quote Line use identical API names and types on both objects, backed by one global value set.
- **Data records:** every record loaded from `data/` has a unique `AGTM_External_Id__c`, and scripts upsert on it so reloads never duplicate. Demo records also carry `Demo_Scenario__c = 'Apple GTM CPQ'`. Org-specific IDs and dates are placeholders resolved by the loader (`{{StandardPricebookId}}`, `{{UserId:<username>}}`, `{{Today+N}}`); never hard-code a record Id or a date that will go stale.
- **Access:** grant object and field access through permission sets (`AGTM_*`) in the persona groups `AGTM_Sales_Rep`, `AGTM_Deal_Desk` and `AGTM_CPQ_Admin`, never through profiles. Every new field or object ships with its permission set changes in the same deploy.
- **Use real names, don't guess:** before writing XML or data that names a field, object, picklist value or field set, check it against `force-app/` or retrieve it from the org (`sf project retrieve start --metadata ...`, or `sf sobject describe`). When editing an existing component that isn't in the repo yet, retrieve the org's copy first and change that, so nothing already in the org is dropped.

### Salesforce CPQ specifics

- CPQ configuration (products, price rules, lookup queries, price actions, discount schedules) is data in `data/`, loaded with scripts, not metadata.
- Quote lines are created through the quote line editor or the CPQ API (`SBQQ.ServiceRouter` calculate/save), never raw DML: inserted lines skip the calculator, so totals are wrong. Apex tests assert totals through the same API.
- Price rule fields that name other fields or objects (Lookup Object, Tested Field, Lookup Field, Source Lookup Field, Price Condition Field) are picklists. Add a custom field's API name as a value there in the same deploy that creates the field.
- Calculations run as the CPQ integration user. Any object or field a price rule or QCP reads needs read access in `AGTM_CPQ_Calc_Access`, which is in `CPQIntegrationUserPermSetGroup`.
- Managed `SBQQ` components can't be deployed as a whole. Managed picklist values and field sets can be extended by deploying the retrieved copy; managed permission set group membership needs a `PermissionSetGroupComponent` record insert.

### Apex

- One trigger per object, with no logic in the trigger body; logic lives in a handler class.
- Bulkify: work on `List<SObject>` and maps, with no SOQL or DML inside loops.
- Enforce sharing and field-level security: classes are `with sharing` unless there's a stated reason, and queries use `WITH USER_MODE` (or `Security.stripInaccessible`).
- Tests create their own data, avoid `SeeAllData=true`, assert outcomes rather than only coverage, and include a bulk (200-record) case for trigger code.

## Commands

```bash
# Deploy / retrieve (deploy only what changed; dry-run first with the same test level)
# Metadata only:
sf project deploy start --source-dir <changed paths> --dry-run --test-level NoTestRun
sf project deploy start --source-dir <changed paths> --test-level NoTestRun
# With Apex (name the tests for the changed code, or use RunLocalTests):
sf project deploy start --source-dir <changed paths> --dry-run --test-level RunSpecifiedTests --tests MyClassTest
sf project deploy start --source-dir <changed paths> --test-level RunSpecifiedTests --tests MyClassTest
sf project retrieve start --metadata "CustomObject:AGTM_Device_Price__c"
sf project retrieve start --manifest manifest/package.xml   # code only: Apex, LWC, Aura, pages, static resources

# Data
node scripts/load-catalog.mjs   # products, standard prices and device price rows from data/catalog/
node scripts/load-rules.mjs     # CPQ price rules, conditions, lookup queries, actions from data/rules/
node scripts/export-rules.mjs   # org -> data/rules/ (rules and children need AGTM_External_Id__c set)
node scripts/load-demo.mjs      # demo accounts, contacts, opportunities, quote from data/demo/

# Apex tests
sf apex run test --test-level RunLocalTests --result-format human --wait 10
sf apex run test --class-names MyClassTest --result-format human --wait 10
sf apex run test --tests MyClassTest.myMethod --result-format human --wait 10

# Anonymous Apex / SOQL
sf apex run --file scripts/apex/hello.apex
sf data query --file scripts/soql/account.soql

# LWC unit tests (Jest)
npm test
npx sfdx-lwc-jest -- path/to/component.test.js

# Lint / format
npm run lint
npm run prettier
npm run prettier:verify
```

A Husky pre-commit hook runs lint-staged: Prettier (with Apex and XML plugins) on staged files, ESLint on Aura/LWC JS, and related LWC Jest tests.
