# Trace — Testing Script (for your own QA before submission)

Run through these tests to make sure everything works before you record.

## Test 1: Landing Page
- [ ] Page loads in under 3 seconds
- [ ] "Try Demo Factory" button works → takes you to Dashboard
- [ ] "View Sample Report" button works → takes you to a report card
- [ ] Hindi toggle works (header changes to हिंदी)
- [ ] Hindi toggle back to English works

## Test 2: Dashboard
- [ ] 4 stat cards visible with numbers
- [ ] Trend line chart renders with dots
- [ ] Top 3 highest batches listed with scores
- [ ] Bottom 3 lowest batches listed with scores
- [ ] Clicking a batch row takes you to its report

## Test 3: Create Batch
- [ ] Form has all 6 fields
- [ ] Product type dropdown works
- [ ] Date picker works
- [ ] Submitting creates the batch and redirects

## Test 4: Resource Log
- [ ] 4 tabs visible (Water, Electricity, Fuel, Waste)
- [ ] Tab switching works
- [ ] + button opens bottom sheet form
- [ ] Can add water entry (litres + source)
- [ ] Can add electricity entry (kWh + solar)
- [ ] Can add fuel entry (amount + type)
- [ ] Can add waste entry (kg + type + disposal)
- [ ] Entries appear in list after saving
- [ ] Running total updates

## Test 5: Report Card
- [ ] Score number displays correctly
- [ ] Score gauge bar animates
- [ ] Batch info section shows all fields
- [ ] Resource metrics table shows total + per unit
- [ ] Deductions table shows each factor with reason
- [ ] Total deduction is calculated
- [ ] Observation text is displayed
- [ ] Comparison text references previous batch

## Test 6: Score Formula (CRITICAL)
Verify these test cases manually:

| Water/unit | kWh/unit | Fuel | Disposal | Tanker | Expected Score |
|-----------|----------|------|----------|--------|---------------|
| 55L | 1.5 | No | None | No | 95 |
| 80L | 3.0 | Yes | landfill | No | 55 |
| 50L | 2.0 | Yes | landfill | Yes | 65 |
| 120L | 4.5 | Yes | unknown | Yes | 20 |
| 30L | 1.0 | No | composted | No | 100 |

## Test 7: PDF Export
- [ ] PDF downloads when tapping "Export PDF"
- [ ] PDF opens correctly
- [ ] PDF has all sections (header, score, metrics, deductions, observation)
- [ ] PDF prints on A4 (test print it)
- [ ] All text is readable in print

## Test 8: Mobile
- [ ] All pages load on 2GB RAM Android phone
- [ ] Touch targets are at least 44px
- [ ] No horizontal scrollbars
- [ ] Bottom nav is sticky
- [ ] Hindi toggle works on mobile

## Test 9: Judges Page (/judges)
- [ ] Feature checklist shows all ✅
- [ ] Score verification table shows correct math
- [ ] All 5 test cases pass (actual = expected)
