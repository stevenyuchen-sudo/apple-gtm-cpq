Last synced: 2026-12-27 from the [Apple GTM/CPQ playbook](https://claude.ai/code/artifact/c77f1765-d5d7-4a3c-bf0e-e3de37a383da)

## Apple catalog and data model

Model each device as one base product whose variants (storage, color, size, material) are configuration choices, not one SKU per variant. iPhone 18 Pro alone is 4 storage tiers × 4 colors = 16 SKUs; across the lineup that's well over 100 SKUs to maintain. In Salesforce CPQ that means Configuration Attributes on the bundle plus a lookup price rule that reads a pricing table. In Phase 4 you rebuild the same idea with Revenue Cloud's native product attributes.

**Talk point:** "In CPQ I priced variants with a lookup price rule against a custom pricing table, keyed on model, storage, material and size, with effective dates. Adding a color is one picklist value, not 16 products. The tradeoff is that fulfillment needs a SKU, so I generate it from the attributes at order time. Revenue Cloud makes attributes first-class, which is one of the clearest wins in the migration."

### Hardware (US list prices, September 2026)

| Product               | Attributes                                                                | Price range (USD)                                                                     |
| --------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| iPhone 18 Pro         | Storage 256GB / 512GB / 1TB / 2TB; color Burgundy, Glacier, Silver, Black | $1,199 / $1,399 / $1,799 / $2,399                                                     |
| iPhone 18 Pro Max     | Same storage and colors                                                   | $1,299 to $2,499 (512GB and 1TB assumed at the same step-ups as Pro: $1,499 / $1,899) |
| iPhone 17             | Storage, color                                                            | $899 (raised from $799 on September 9, 2026)                                          |
| Apple Watch Series 12 | Case 42mm / 46mm; aluminum, titanium, ceramic; GPS or GPS + Cellular      | $399 (42mm aluminum GPS) to $949 (46mm ceramic cellular)                              |
| Apple Watch Ultra 4   | Finish Black / Natural                                                    | $799                                                                                  |

Sources: [Digital Trends](https://www.digitaltrends.com/home-theater/apple-just-launched-a-whole-bunch-of-new-devices-heres-how-much-they-all-cost/), [Upgraded Points](https://upgradedpoints.com/news/apple-september-2026-event-travel-features/), [Wikipedia: iPhone 17](https://en.wikipedia.org/wiki/IPhone_17). Series 12 sample points: 46mm aluminum GPS $449, 42mm aluminum cellular $499, 42mm titanium cellular $699, 42mm ceramic cellular $899.

The iPhone 17 price change is a gift for the demo: it lets you show effective-dated pricing, where quotes created before September 9 keep $799 and new quotes get $899.

### Services and add-ons (illustrative prices, label them as such)

| Product                                               | Selling model                            | Why it's in the catalog                                        |
| ----------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------- |
| AppleCare for Enterprise (per device)                 | Term-defined, annual                     | Subscription line: proves co-termination, renewals, amendments |
| Device management subscription (per device per month) | Term-defined, monthly billing            | Recurring revenue next to one-time hardware                    |
| Cellular activation                                   | One-time, required with cellular Watches | Drives a constraint rule                                       |
| Trade-in credit (by model and condition)              | One-time, negative price                 | Shows credits and margin impact                                |
| Cases and bands                                       | One-time                                 | Optional bundle components                                     |
| Deployment services (setup, etching, staging)         | One-time, per device                     | Services margin; quantity tied to device count                 |

### CPQ catalog design (reference for Phases 1 to 3)

This is the target design, not a build step. You build it in pieces: base products, the pricing table and the Standard Bundle in Phase 1 (steps 3, 5 and 6), and the Frontline and Executive Bundles in Phase 2 (step 2). Before Phase 1, save this section as `data/catalog-spec.md` in the repo so Claude has one written spec to build from. The file is a copy, so save it again whenever this section changes.

- **Product families:** iPhone, Apple Watch, Services, Accessories
- **Base products:** iPhone 18 Pro, iPhone 18 Pro Max, iPhone 17, Watch Series 12, Watch Ultra 4, plus each service and accessory
- **Configuration Attributes:** storage and color (iPhone); case size, material, connectivity and watch color (Watch); case color (Accessories); chip, memory, storage and color (Mac). Set on the bundle and applied down to the options so the rep picks once per bundle. Values that never change in a bundle are preset on its options instead.
- **Pricing table:** a custom object, `AGTM_Device_Price__c`, with product, storage, case size, material, connectivity, chip, memory, effective start and end, and price. Three lookup price rules (iPhone, Apple Watch, Mac) read it.
- **Bundles:** Standard Bundle, BND-STD (iPhone 18 Pro + aluminum Watch Series 12, GPS or cellular + AppleCare); Frontline Bundle, BND-FRONTLINE (iPhone 18 Pro Max + Watch Ultra 4 + iPhone 18 Pro Max Silicone Case, $49 + Cellular Activation, with optional AppleCare); Executive Bundle, BND-EXEC (iPhone 18 Pro 1TB + titanium Watch Series 12 + Cellular Activation, with optional AppleCare). Names describe the configuration, not the buyer's industry, so the same catalog sells to any customer. Each bundle uses Product Features (Phone, Watch, Protection, Activation, Accessories) and Product Options.

CPQ also has a separate attributes feature; Trailhead's [Personalize Smartwatches with Salesforce CPQ Attributes](https://trailhead.salesforce.com/content/learn/projects/personalize-smartwatches-with-salesforce-cpq-attributes/set-up-a-cpq-enabled-org) project uses it on a smartwatch scenario. Do that project first; it's a near-perfect warm-up and you can mention you weighed it against the lookup-table approach.

**Build it with Claude Code (optional shortcut for Phase 1 steps 3, 5 and 6).** Those steps say what to build; this creates the records in one reviewed pass. The price rule, product rules and discount schedule in steps 5, 7 and 8 use the same JSON-then-load pattern with their own prompts.

1. **Save the spec.** Copy this section, with the list prices from this playbook, into `data/catalog-spec.md` and commit it.
2. **Create the object and external ID fields.** Prompt: "Create the AGTM_Device_Price__c custom object with the fields in catalog-spec.md, and add an AGTM_External_Id__c field (Text 80, Unique, External ID) to it and to Product2, the CPQ product feature, option and configuration attribute objects, and the CPQ rule objects (price rules, price conditions, price actions, lookup queries, product rules, error conditions, product actions, configuration rules, discount schedules and tiers). Also add the twin fields AGTM_Storage__c, AGTM_Color__c, AGTM_Case_Size__c, AGTM_Material__c, AGTM_Connectivity__c, AGTM_Chip__c and AGTM_Memory__c (backed by global value sets) to both SBQQ__ProductOption__c and SBQQ__QuoteLine__c, with the persona and integration user access described in Phase 1 step 5, in the same deploy. Deploy to apple-cpq." Approve the deploy. This covers the "create" part of step 5.
   - Why: record IDs differ in every org. Your own keys (like `IPH18P-256-BLK`) let you reload the catalog anywhere without duplicates and feed the Phase 4 converter.
3. **Generate the records as JSON.** Prompt: "From catalog-spec.md, write JSON in data/catalog/ for the Phase 1 records: products, Standard Price Book entries, the Standard Bundle's features, options and configuration attributes, and the AGTM_Device_Price__c rows. Give every record an AGTM_External_Id__c and link records by external ID. Show me the plan and record counts before importing."
   - Every product needs a Standard Price Book entry, or reps can't add it to a quote.
4. **Review the JSON.** Check names, prices, the 1:1:1 option quantities, and that every record has a key. This is what keeps bad data out of the org.
5. **Import.** Let Claude load the files with the Salesforce CLI. It asks before running, because of your `.claude/settings.json` rules. The local DX MCP server can only query, so loading goes through the CLI.
6. **Verify.** Prompt: "Using the Salesforce MCP tools, count the products, options and AGTM_Device_Price__c rows in apple-cpq and compare them with data/catalog/." Then open the Standard Bundle in the quote line editor and configure one.
7. **Commit** `data/catalog/` on your phase branch. Phase 2 step 11 turns this one-time load into a reusable upsert script.
