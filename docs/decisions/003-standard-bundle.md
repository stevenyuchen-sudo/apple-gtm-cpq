# 003: Standard Bundle structure

Phase 1 step 6. Decided 2026-12-27.

## Components carry the price

**Choice.** `BND-STD` is a $0 parent with three required component options (iPhone 18 Pro, Apple Watch Series 12, AppleCare for Enterprise), each with quantity fixed at 1. `SBQQ__Bundled__c` is false on all three.

**Why.** Bundled options are included at no charge, so checking it would zero out the device price the variant price rules set. Component quantities multiply by the bundle quantity, so 500 bundles give 500 of each.

## Five rep choices, one preset value

**Choice.** Storage and Color sit in the Phone feature; Watch Case Size, Connectivity and Watch Color sit in the Watch feature. All five are required, applied to the options and have no default. Material is preset to Aluminum on the Watch option.

**Alternative.** Preset the Watch to cellular, or make Material a choice too.

**Why.** The Watch price rule matches on case size, material and connectivity together. If any is blank, no `AGTM_Device_Price__c` row matches and the Watch falls back to its $399 price book price. Required attributes prevent that. Aluminum has a price row for every size and connectivity, so every combination a rep can pick gets a price. Titanium belongs to the Executive Bundle.

## Watch Color is its own field

**Choice.** `AGTM_Watch_Color__c` on Product Option and Quote Line, backed by its own global value set, separate from `AGTM_Color__c`.

**Alternative.** Use one Color field and place an attribute in each feature.

**Why.** An attribute's Feature only controls where it appears. Apply to Product Options can still copy its value to every option in the bundle, so a shared field would put the iPhone's color on the Watch line.

**What it affects later.**

- Lines can hold attributes that belong to another product in the bundle. Pricing is unaffected, because each price rule reads only its own family's attributes. The quote template (step 9) and SKU generation (Phase 3) should read only the attributes that apply to each line's product family.
- The step 7 activation rules test for `GPS + Cellular` and `GPS`, the exact picklist values.
- Each new attribute field needs its API name added to the managed `SBQQ__ConfigurationAttribute__c.SBQQ__TargetField__c` picklist.

## Key scheme

`BND-STD-FEAT-<FEATURE>`, `BND-STD-OPT-<PRODUCT CODE>` and `BND-STD-ATTR-<ATTRIBUTE>`. The Frontline and Executive Bundles follow the same pattern with their own prefix.
