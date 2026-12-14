# Jakarta design system

Use a warm paper canvas, dark green ink and pastel surfaces. Mint marks the active plan, peach marks ideas, blue marks transport and lavender marks shared planning. Always pair colour with text or an icon. Use dark text on pastels and light text on dark actions. Maintain at least 4.5:1 contrast for standard text and 3:1 for large text and controls.

Use system sans for controls and a serif display face for trip titles. Space on a 4 px grid, round cards at 20 px and keep touch targets at least 44 px. Respect safe areas, system theme and reduced motion. Use visible focus, labelled controls, native modal focus management and text equivalents for map markers.

The prototype stylesheet owns tokens. Reuse day selectors, stop rows, panels and action buttons. Review the in-app catalogue in both themes before changing tokens. Production components need loading, empty, failure, offline, conflict, disabled and long-text examples. Test at 320 and 390 px, desktop width, increased text size and with VoiceOver. Keep trip imagery customizable without changing semantic colour meanings.

## Patterns added December 2026

- **Pill:** a 28–36 px rounded label for a status, always icon or words plus colour. Lilac marks an open shared alternative, mint something applied or in your favour; an outlined pill is neutral.
- **Notice:** a full-width pastel band above a page for its mode, such as the sample wallet. Lilac, because it concerns shared planning.
- **Wallet money:** mint means money coming to you, peach money you owe, always written out ("You're owed Rp 188.950", "You owe RM 20.00"). Amounts never wrap mid-figure. Settle-up actions say what they record and confirm with the people and amount.
- **Verified line:** a quiet check-mark line with a Remove button for a linked external record, such as a Google-verified location. No pill or link when the row already has its own action.
- **Buttons** wrap only between words and keep at least 44 px; secondary actions in tight rows use short labels and put detail in the confirmation.
