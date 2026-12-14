# Design system: Graphite + pastel, lean

14 December 2026 · Claude Code · branch claude/intelligent-faraday-04z8xy

## What the owner asked

The old UI felt like a toy: green primary colour, serif headings, large rounded pastel blocks, too many words. The owner wanted something more modern and flat, but liked the pastels and the Home illustration. The process was:
- three flat directions (A Graphite, B Harbour, C Clay);
- two hybrids with pastels and the banner back (D, E);
- a leaner D (F).

The owner chose F. How adding and editing stops works is deliberately left for the next round, which is UX rather than visuals.

## What changed

- Tokens and rules in DESIGN_SYSTEM.md; implementation in prototype/style.css. Class names are unchanged, so feature code was barely touched.
- Markup:
  - 24-hour times via `hhmm()`;
  - stop rows show time first;
  - day tabs carry day colours;
  - Home has Days, Budget and Ideas sections without coloured cards;
  - wallet balances are cards with signed figures;
  - settle-up buttons read "Paid", with aria-label "Mark paid: …".
- The smoke test now waits for the "Days" heading, and finds the peach balance card and the "Mark paid" label.

## Checks

- `npm run preview:publish` (unit tests, seed, tsc, build).
- `backend/smoke.py` passed.
- Contrast:
  - `--quiet` 5.8:1 on paper;
  - dark `--quiet` 8.2:1;
  - `--field` border 3.15:1;
  - ink on pastels ≥ 14:1.
- Visual checks at 390 px in light and dark: Home, Itinerary, Ideas, Wallet, Profile, Components and the stop dialog.

## Next

- UX of adding and editing a stop (bottom sheet, fewer fields).
- Trim the remaining long help text in the editor, the wallet form and Profile.
