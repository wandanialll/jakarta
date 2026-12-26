# Decisions

Newest first. Add a row whenever a choice is settled.

| Date | Decision | Why | Source |
| --- | --- | --- | --- |
| 2026-12-26 | Shared checklist before the trip: every member ticks, adds and assigns; only whoever added an item or an editor removes it. Running late is for editors and never moves protected stops | One list the group actually sees; small, reversible changes | Owner gave Claude Code free choice of features |
| 2026-12-18 | The live trip plan is the member database: the public page and guest preview read /api/public/plan (stops only); assistants edit days with `api.py plan` over SSH through the app's checks. Repo plan files become background and fallback | Owner wants changes without merging and redeploying; public page shows the live plan | Owner, in Claude Code |
| 2026-12-18 | No motorbikes or bikes of any kind (no GrabBike, GoRide, bike or e-scooter hire); cars, trains and walking only. Guided tours are optional: visiting on our own is fine | Group preference | Owner, in Claude Code |
| 2026-12-15 | Every member sees who is on the trip (name, initials, role) | A group trip needs a visible group; names were already visible to members through the wallet | Owner via Claude Code |
| 2026-12-15 | Four tabs (Home, Itinerary, Ideas, Wallet); the map is a switch inside Itinerary; page actions open sheets; maintenance lives on Profile | Explore repeated the itinerary, and long inline forms and footer tools pushed what people came for down the page | Owner gave Claude Code autonomy over UX flow |
| 2026-12-15 | No backup outside the server. The daily encrypted snapshots stay on the Droplet with their key | Owner accepts that losing the Droplet loses the private plan and wallet | Owner |
| 2026-12-15 | Home becomes Today during the trip. Each member chooses whether a device keeps the plan for reading without signal | Useful while walking around; a shared laptop shouldn't keep a copy by default | Owner approved Today with offline reading; opt-in per the existing privacy rules, proposed by Claude Code |
| 2026-12-14 | A place in Ideas has no day or time; an editor assigns them when adding it to the plan | It is only an idea at that point | Owner |
| 2026-12-14 | Adding a place from Ideas uses the same form as Add stop | One way to enter a place, and nothing to retype | Owner |
| 2026-12-14 | Change one stop at a time, saved at once with Undo; no whole-day drafts | Drafts were confusing and lost on reload | Owner, proposed by Claude Code |
| 2026-12-14 | The owner can remove a member; their name stays on past entries | Shared costs and history must still add up | Owner, proposed by Claude Code |
| 2026-12-14 | New design system "Graphite + pastel, lean": flat graphite structure (one sans font, 12 px radius, hairline lists, graphite primary buttons), pastels kept as meaningful accents (day colours, stop types, balances, active tab) and the illustrated Home banner kept; fewer words and 24-hour times | The old look felt toy-like and wordy, but the owner liked the pastels and the illustration; chosen from mockups A–F | Owner via Claude Code |
| 2026-12-14 | Wallet contract agreed as proposed: anyone in an expense can record it; only the recorder edits or voids; rupiah entries prefill the trip rate, editable, snapshotted; personal totals in ringgit; money-changer exchanges optional, personal, not spending; settle-up computed over the group and shown per person | Simple for four friends, private by default, correct balances | Owner via Claude Code |
| 2026-12-14 | An idea's author or the trip owner can delete it; its comments, votes and proposal go, itinerary days and history stay, activity lines remain | Owner wants a way to remove ideas without touching the plan or needing a migration | Owner via Claude Code |
| 2026-12-14 | Google search in the editor is for finding and verifying a location; the stop's card and Google Maps button are enough in the itinerary. The editor shows "Location verified on Google" with Remove instead of a Maps link chip | The chip duplicated the Maps button and its wording confused | Owner via Claude Code |
| 2026-12-14 | Replace in-app Google place cards with Open in Google Maps (place ID link); Search Google is the only billed step | Maps links are free and the Maps app shows hours, photos and reviews better on a phone | Owner via Claude Code |
| 2026-12-14 | Drop the Google strips from itinerary rows; Google details stay one tap away in each stop (Show Google listing) | The free tier is 1,000 requests a month and row strips reload on every view, so they would use it up before the trip | Owner via Claude Code |
| 2026-12-14 | Show a compact Google strip (photo, rating, open now) under each Google-picked stop in the itinerary; the traveller's name stays the title | Owner wants a preview in the itinerary; loading near the screen keeps billed requests low | Owner via Claude Code |
| 2026-12-14 | One place field: typed words are the stop name, Search Google links only the place ID ("Exact place on Google Maps"); no Google name in the itinerary list; no linked marker on rows | Two inputs for one thing was clunky, Google's text can't be stored, and "linked" meant nothing to travellers | Owner via Claude Code |
| 2026-12-14 | Claude Code merges its own tested PRs like Codex; PRs are an audit trail | Avoid waiting on the owner for routine merges | Owner via Claude Code |
| 2026-12-14 | Fix Google Places before the wallet; adapt Mana's lookup (search on submit, explain failures, pastel tokens) instead of sharing code | Owner's lookup failed on a real iPhone; Mana's version is cheaper and says why it fails | Owner via Claude Code |
| 2026-12-14 | Keep Home Screen updates in place, make push and Google Places optional and allow advisory votes on confirmed stops | Avoid reinstalls and keep changes visible to the group | Owner via ChatGPT |
| 2026-12-14 | Keep shared days member-only, with editor grants and explicit owner confirmation for protected changes | Preserve the public itinerary while planning privately | Owner via ChatGPT |
| 2026-12-14 | Allow phone approval with a fresh passkey and revocable laptop sessions | Support laptops without a synced credential | Owner via ChatGPT |
| 2026-12-14 | Host member API and encrypted daily snapshots on the existing Droplet | Keep private state outside public releases and restrict enrollment to invitations | Owner via ChatGPT |
| 2026-12-14 | Keep an audit PR for each change and let Codex merge its own tested PRs | Avoid routine manual merges | Owner via ChatGPT |
| 2026-12-14 | Build a standalone personal workspace with pastel UI, public trip summaries and invited editing | Keep planning usable across chatbots and on iPhone | Owner via ChatGPT |
| 2026-12-14 | Publish main on the Jakarta Droplet alongside GitHub Pages | Automatic deployment without a personal computer | Owner via ChatGPT |
| 2026-12-13 | Monas tower in the 7–10 pm session; Saturday afternoon reordered (Istiqlal 4:15, Monas park 5:30, dinner on Sabang 6:15, tower 7:00, Grand Indonesia 8:30) | The tower is closed 4–7 pm; shopping after sunset suits the Sabbath | Owner, from Claude Code's checks |
| 2026-12-13 | Board the Bogor train at Gondangdia instead of Sudirman | Gondangdia is on the Bogor line: no change at Manggarai | Owner, from Claude Code's checks |
| 2026-12-13 | Budget RM375–565 per person before shopping (was RM400–650) | Recalculated from checked 2026 prices | Owner, from Claude Code's checks |
| 2026-12-13 | Use this GitHub repo as the shared trip plan for every LLM | One source of truth across chats and tools | Claude Code |
| 2026-12-13 | Stay at Thamrin Residence | Central, near Grand Indonesia and Thamrin City | Original Claude chat |
| 2026-12-13 | Sunday day trip to Bogor by KRL (Bandung kept as alternative) | Cheap, under 2 h, no driver needed | Original Claude chat |
| 2026-12-13 | Saturday church: Jakarta Central Church at Pacific Place (JISDAC as backup) | English service, near the stay | Original Claude chat |
