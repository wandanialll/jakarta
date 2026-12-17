# Plan review: timing and facts (17 Dec 2026)

- Assistant: Claude Code (trip-planner subagent) · Date: 2026-12-17
- Scope: plan/*.md, data/trip.yaml, todo.md, decisions.md checked against web sources for 8–11 Jan 2027.
- Method: WebSearch (standard) in Indonesian and English, plus WebFetch of the Gebrak Monas page. No official sites fetched directly except via search snippets; most sources are news or guide sites.

## Searches and sources

| # | Query / page | What it said | Confidence |
| --- | --- | --- | --- |
| 1 | "jam buka Museum Nasional Indonesia 2026 Sabtu tiket" → CNN Indonesia (Jan 2026), Metro TV (Oct 2025) | Tue–Sun 08:00–20:00, closed Mon and national holidays; Rp50,000 adult since 1 Jan 2026 | High |
| 2 | "Masjid Istiqlal tur wisatawan jam kunjungan 2026" + English query → SilverKris, Airial, Indonesia.travel | Free tours from the info desk, roughly half-hourly, last about 4:30 pm; pauses at prayers; non-Muslims view the hall from a balcony. No official 2026 schedule found | Low–medium |
| 3 | "TWA Mangrove Angke Kapuk jam buka harga tiket wisatawan asing 2026" → Popbela, Orami (Dec 2023), Wahana News (2022), Traveloka | Weekdays 08:00–18:00, weekends 07:00–18:00. Foreigners Rp125,000 weekday / Rp175,000 weekend (2022–23); local Rp30,000/35,000; Traveloka "from USD 23.50" (unclear category) | Hours high; foreigner price low |
| 4 | "Kebun Raya Bogor jam buka harga tiket akhir pekan 2026" → Metro TV (Jan 2026), IDN Times (2026), Antara | Weekend 07:00–16:00 (Metro TV) vs 08:00–16:00 daily (IDN Times); Rp15,500 weekday / Rp25,500 weekend; tickets online at tiketkebunraya.id | Price high; opening time medium |
| 5 | "Isra Miraj 2027 … SKB 3 menteri" → Setneg, Kompas, Viva | Isra Mi'raj Tue 5 Jan 2027; SKB signed 15 Sep 2026; no holiday 8–11 Jan | High |
| 6 | "Monas jam buka puncak tugu sesi malam 2026" + WebFetch Gebrak (7 Dec 2026) | Sessions 08:00–16:00 and 19:00–22:00, closed Mon; park 07:00–24:00; tower Rp24,000 adult; JakCard/Bank Jakarta only, Rp50,000 card incl. Rp20,000 balance. **Tower closed for cleaning from 9 Sep 2026; Dec 2026 reopening target, no confirmed date** | Hours/price medium-high; closure high, reopening unknown |
| 7 | "Tugu Monas ditutup sementara pembersihan September 2026" → Gebrak (Sep 2026), Metro TV, iNews | Same closure; cleaning about six months; reopening to be announced | High that it closed; unknown whether reopened by Jan |
| 8 | "Pagi Sore PIK Golf Island jam buka" → Chope | Address at Rukan Golf Island; no hours; no Chope reservations | Hours unverified |
| 9 | "waktu tempuh KRL Gondangdia ke Bogor" → Rome2rio, Bisnis (Nov 2023) | About 1h16, every ~20 min; Bogor–Manggarai 62 min (KAI Commuter) | Medium |
| 10 | "jadwal kereta bandara … BNI City malam 2026" → Bisnis (Sep 2025), Trip.com, RCTI+ (Bogor extension 1 Dec 2026) | 05:57–22:57 from the airport, 30-min interval on weekdays, hourly at weekends; Bogor extension doesn't change the BNI City route | Medium |

## Conflicts

- Bogor gardens weekend opening: 07:00 (Metro TV) vs 08:00 (IDN Times). Plan's 9:15 arrival works either way.
- Monas tower: Dec 2026 article lists normal sessions but also says the tower was closed for cleaning with no confirmed reopening. Treated as unconfirmed.
- Mangrove foreigner price: Rp125k (2023) vs USD 23.50 (Traveloka). Plan's 35k–170k range covers both.
- Istiqlal: SilverKris lists odd hours (Sat 4 am–11 pm, closed Sun); not relevant to Saturday plan.

## Timing review per day (not applied; recommendations)

- **Fri:** land 18:10 + immigration/bags 45–60 min + Skytrain ≈ 19:20 at the rail station; with a 30-min interval and 48-min ride, BNI City ≈ 20:15–20:45, not 20:00. Supper at 21:15 may slip to ~21:45; still well before 01:00 closing.
- **Sat:** 9:20 church time unconfirmed (listings 9:30 or only 2:30 pm); if only 2:30 pm, the afternoon breaks. Museum 2–4 pm fine. Istiqlal 4:15 is just before the reported last tour. Monas park 5:30 → Sabang 6:15 → back to Monas 7:00 gives ~30 min to eat plus two Grabs; tower may still be closed.
- **Sun:** Car Free Day (05:30–09:00) closes Thamrin; a car from the residence may detour, walking to Gondangdia (~1.5 km) is safer. Rest is realistic: train ~1h16, gardens 9:15–12:30, return 2:30 → ~4:00.
- **Mon:** 9:00 Monday rush, Thamrin → PIK 45–60 min may be 60–90; the 10:20 mangrove time may slip. Airport by 5:00 for 19:25 is fine; leave earlier if raining.

## Limits

- No official sites fetched (museumnasional.or.id, istiqlal.or.id, Monas Instagram, KAI Access) — search snippets and news only.
- Traffic times are estimates, not measured.
- Church times can only be confirmed with the church.
