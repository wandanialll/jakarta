# Jakarta design system

**Graphite + pastel, lean.** Flat graphite structure carries the interface; pastels and the skyline illustration carry meaning and personality. Agreed with the trip owner on 14 December 2026, replacing the earlier serif, green and pastel-surface style. The prototype stylesheet (`prototype/style.css`) owns the tokens. Review the in-app catalogue (/preview/components/) in both themes before changing them.

## Principles

1. **Lean.** Lists sit directly on the page with hairline dividers. Use a card only for something that must stand out: the Home banner, the next stop, a wallet balance, a dialog.
2. **Colour means something.** Neutral greys do the structural work. A pastel always marks a meaning (below) and is paired with words or an icon.
3. **Few words.** Label, don't explain. One short line of help at most; put detail in the confirmation or a dialog. Prefer "Edit", "Paid", "Itinerary" over sentences.
4. **One playful surface.** The illustrated peach banner on Home is the brand moment. Don't add more illustrations or gradients elsewhere.

## Tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | #faf9f5 | #141413 | Page background (warm off-white) |
| `--panel` | #ffffff | #1d1d1b | Inputs, outlined buttons, dialogs, the tab bar |
| `--soft` | #f1efea | #272724 | Segmented-control track, hover, progress track, neutral balance |
| `--ink` | #18181b | #f2f1ed | Text and icons |
| `--quiet` | #63625d | #aeada6 | Secondary text, section labels |
| `--line` | #e7e5df | #2f2e2b | Hairlines and borders |
| `--field` | #8f8d86 | #6b6a64 | Input borders (3:1 against the page, so fields stay visible) |
| `--action` / `--on` | #18181b / #fff | #f2f1ed / #141413 | Primary button (graphite) and its text |
| `--focus` | #2563eb | #7aa7ff | Focus ring and focused field border only |
| `--plus` / `--minus` | #15803d / #b42318 | #6fd19a / #ff9b8f | Signed money text where a tint isn't used |
| `--r` / `--r-sm` | 12 px / 8 px | | Cards, buttons, segmented control / fields, tiles, in-row buttons |

### Pastels and their meanings

| Pastel | Means |
| --- | --- |
| Mint `--mint` | Friday 8; applied or in your favour; money coming to you |
| Peach `--peach` | Saturday 9; food; money you owe; the Home banner (with `--sky`) |
| Lilac `--lilac` | Sunday 10; places to stay; ideas and shared planning; the active tab; mode notices |
| Blue `--blue` | Monday 11; transport and flights |

A day keeps its pastel everywhere: Home date tile, the selected day in the segmented control. Pastels fill **small** things (tiles, the active tab, a balance card, a status label), never a whole page or list.

## Type

One system sans family (`-apple-system`, Segoe UI, Roboto). No serif.

| Role | Size / weight |
| --- | --- |
| Page title (`h1`) | 28 / 700, −0.025em |
| Banner title | 34–56 / 700 |
| Section title (`h2`) | 20 / 700 |
| Section label (`.label`) | 12 / 600, uppercase, 0.06em, `--quiet` |
| Row title | 15 / 550 |
| Body | 15 / 400 |
| Secondary (`small`) | 13 / 400, `--quiet` |
| Balance figure | 22–30 / 700, tabular numbers |

Times use the 24-hour clock in WIB ("18:10"). Money never wraps mid-figure (`.money`). Signed balances use + and − with words ("You're owed", "You owe").

## Components

- **Sizes and spacing.** Two button heights only: 44 px (standard, primary, sheet actions) and 36 px (compact: in-row actions and section-header links). Fields are exactly 44 px. Sections are 28 px apart; a section title keeps 6–12 px from the list below it; buttons placed straight in a section wrap with 8 px gaps. A sheet's main action fills its width.
- **Buttons.** Primary: graphite fill, 44 px, radius 12. Secondary: outlined on `--panel`. Plain: text only, for section-header links ("Map", "Wallet"). In-row actions (e.g. "Paid") are 36 px with radius 8, still above WCAG 2.2 target size. Buttons wrap only between words.
- **Section header.** `.between.section` with a `.label` heading and an optional plain link or small primary button on the right.
- **Row.** 56 px minimum, 8 px vertical padding, hairline above (none above the first). Order: time (44 px, tabular) → 28 px pastel icon tile or 34 × 40 date tile → title and `small` meta → trailing value, action or chevron.
- **Segmented control** (`.tabs`). `--soft` track, selected item raised on `--panel`, or tinted with the day's pastel.
- **Bottom tab bar** (phones). Four tabs: Home, Itinerary, Ideas, Wallet. Profile is the avatar in the header (a person icon until you sign in). `--panel` with a hairline; the active item gets a lilac pill behind its icon.
- **Page layout.** What you came for first, the main action next, settings and maintenance last. One primary action per page opens a sheet (Add stop, Add idea, Add expense) instead of a long form inline. The map is a Map/List switch on the Itinerary, not its own tab. Check for updates and Components live only on Profile.
- **Fields.** Label above (13 / 600), 44 px input on `--panel`, 16 px text (iPhones zoom in on anything smaller and the page then slides sideways), 1 px `--field` border, radius 8, `--focus` border when focused.
- **Balance card** (`.balance`). Mint when owed, peach when you owe, `--soft` when settled. Small label, large signed figure.
- **Chips and stepper** (`.chips`, `.stepper`). Pill toggles for choosing people (pressed: lilac with ink border) and a 44 px minus/plus pair around a number, as in the wallet's Items and Shares splits.
- **Notice** (`.notice`). One short lilac line above a page for its mode, such as "Sample wallet · resets on refresh".
- **Status label** (`.pill`). 6 px radius, icon or words plus colour: lilac open alternative, mint applied, outlined neutral.
- **Verified line.** A quiet check-mark line with a Remove button for a linked external record, such as a Google-verified location.
- **Dialog.** `--panel`, radius 16, 20 px padding.
- **Sheet** (`.sheet`). A dialog for one task. On phones it rises from the bottom, full width, top corners 20 px. Title and Close on top, `.actions` at the end: red Remove or an outlined action left, one primary filling the rest. The primary says what happens ("Add to Fri 8"). Closing asks first only if something was typed.
- **One form per thing.** A stop is always entered with `StopForm`, whichever sheet it sits in. Ask for a detail only when it's needed: a place in Ideas has no day or time until Add to plan. A sheet that covers two kinds starts with a segmented control (Idea or Place) and keeps what was typed when switching.
- **Place field** (`.placeInput`). One input with Search Google inside it on the right.
- **Switch** (`role="switch"`). An on/off setting for the row it sits in, with a short label. Use a checkbox to pick people from a list.
- **Checklist** (`.checklist`). Home before the trip: "Before we go · N of M done", one row per task (checkbox, text, who or "Done by", a 36 px Anyone/name select, remove), an add field, done items behind "Show done".
- **Running late** (`.upNext .late`). Under the next stop on Today, editors only: "Running late?" with +15 min, +30 min and +1 h compact buttons; asks before moving.
- **Group** (`.row.person`). Who is going, on Home: lilac initials circle, name (with "you"), role underneath. Never budgets, diet or constraints.
- **Next stop card** (`.upNext`). One per page, on Home during the trip, in place of the banner. Filled with the day's pastel: label with the time left, 22 px time and name, then "Leave by" and how to get there, Details and Google Maps. Show "Leave by" only when the note clearly describes the way to that stop.
- **No signal.** One lilac notice with the time of the saved copy. Hide what can't work instead of letting it fail.
- **Saved bar** (`.toast`). Graphite bar above the tab bar with the result and Undo, 10 seconds. The changed row (`.row.fresh`) is tinted mint meanwhile. Save at once and offer Undo instead of asking for a review first.
- **Suggestion bar** (`.proposal`). Lilac row above a day: what, who, Review.
- **Idea card** (`.idea.card`). One bordered card per idea: 18 px title, then who and which day, status label, details, Vote and Comment. A suggested change keeps its full-day list folded.
- **Comment** (`.comment`). Always smaller than what it answers: initial, quiet name and a 14 px `--soft` bubble nested in the card under a hairline. Show the newest two, with "Show all". The text field appears after Comment is tapped.
- **Conflict.** A peach notice inside the sheet: who changed it, what it is now, Keep mine or Use theirs. Never overwrite silently.

## Accessibility and quality bar

Pair colour with text or an icon. At least 4.5:1 for text and 3:1 for controls; dark text on pastels. Touch targets 44 px (36 px for in-row secondary actions). Visible focus ring, labelled controls, native dialog focus, text equivalents for map markers. Respect safe areas, system theme and reduced motion. Test at 320 and 390 px, desktop width, increased text size and VoiceOver. Production components need loading, empty, failure, offline, conflict, disabled and long-text examples in the catalogue.
