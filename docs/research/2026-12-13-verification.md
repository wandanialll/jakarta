# Research log: itinerary verification, 13 Dec 2026

This is the full record behind [plan/checks.md](../../plan/checks.md): what was checked, how, every search run, what each source said (including where sources disagreed), what was concluded, and what remains uncertain. Nothing found during the research is left out.

- **Researcher:** Claude (Claude Code), acting as the repo's orchestrator
- **Date of research:** 13 Dec 2026 (trip: 8–11 Jan 2027)
- **Plan version checked:** `main` at commit `ce44c02`
- **Result:** [plan/checks.md](../../plan/checks.md); changes in PR #3

## Method

1. Every factual claim in the plan (entry rules, opening hours, prices, routes, payment methods) was listed and searched.
2. Searches used a web search tool that returns a list of result pages and a summary of what they say. **Pages were mostly not opened one by one**: findings rely on those summaries and the titles and dates of the result pages. Where a summary quoted a page, that page is cited.
3. Indonesian-language queries were used for local facts (hours, fares), because local news covers them in more detail and more recently than English sites.
4. Preference order for sources: government or operator > national news dated 2026 > travel guides > directories and resellers.
5. Where sources disagreed, the newest dated source from the most authoritative publisher was preferred, and the disagreement is recorded below.

### Limits

- **No official sites were read directly.** The session's network blocks most hosts, and the search tool reached operator sites only through news coverage. Official pages (KAI Commuter, Monas, Museum Nasional, allindonesia.imigrasi.go.id) should be checked before travel.
- **Search summaries can be wrong.** They are a model's reading of the pages. Figures that matter for the plan are cited to the page the summary named.
- **Prices change.** Grab fares are estimates from distance, not quotes. Ticket prices are as published in 2026.
- **The original plan's research is not documented.** The plan was first written in a claude.ai chat (imported unchanged in commit `3b65b20`); its method and search history are not available. This log covers only the 13 Dec verification.

## Searches run

32 searches, in order:

| # | Query | Topic |
| --- | --- | --- |
| 1 | All Indonesia arrival card allindonesia.imigrasi.go.id requirement 3 days before arrival 2026 | Entry |
| 2 | Soekarno-Hatta airport train BNI City fare schedule last train 2026 | Airport |
| 3 | Malaysia passport visa-free Indonesia 30 days 2026 | Entry |
| 4 | Museum Nasional Indonesia jam buka harga tiket wisatawan asing 2026 | Saturday |
| 5 | Monas jam buka tiket puncak JakCard 2026 Senin tutup | Saturday |
| 6 | Kebun Raya Bogor harga tiket wisatawan asing jam buka 2026 | Sunday |
| 7 | KRL Commuter Line pembayaran kartu kredit tap contactless QRIS tiket 2026 | Payments |
| 8 | MRT Jakarta tap kartu kredit Visa Mastercard contactless 2026 | Payments |
| 9 | Istiqlal Mosque visitor hours non-Muslim tour 2026 | Saturday |
| 10 | Taman Wisata Alam Angke Kapuk jam buka harga tiket wisatawan asing 2026 | Monday |
| 11 | Malaysia QR payment Indonesia QRIS DuitNow MAE cross-border 2026 | Payments |
| 12 | Nasi Goreng Kambing Kebon Sirih jam buka | Friday |
| 13 | By The Sea PIK penitipan koper gratis turis bandara | Monday |
| 14 | Jakarta Central Church Pacific Place Sabbath service time | Saturday |
| 15 | KRL Sudirman ke Bogor transit Manggarai atau Gondangdia langsung tarif waktu tempuh 2026 | Sunday |
| 16 | kurs ringgit rupiah Desember 2026 | Money |
| 17 | BMKG puncak musim hujan Jakarta Januari 2027 banjir prediksi | Risks |
| 18 | Gereja Katedral Jakarta jam kunjungan wisata museum Sabtu 2026 | Saturday |
| 19 | Peron 6-8 Stasiun Bogor ditutup sementara sampai kapan | Sunday |
| 20 | tarif KRL Sudirman Bogor 2026 Rp | Sunday |
| 21 | Pantjoran PIK jam buka; Pagi Sore PIK jam buka harga | Monday |
| 22 | Grab dari Bandara Soekarno-Hatta ke Thamrin tarif 2026 waktu tempuh | Airport |
| 23 | Car Free Day Jakarta Thamrin jam 2026 Minggu | Sunday |
| 24 | AirAsia Malaysia Airlines Kuala Lumpur Jakarta Soekarno-Hatta terminal 2026 | Airport |
| 25 | Whoosh kereta cepat Halim Padalarang Tegalluar tarif 2026 waktu tempuh | Sunday alternative |
| 26 | Pagi Sore PIK Pantai Indah Kapuk restoran padang jam buka alamat | Monday |
| 27 | akurat By The Sea PIK produk lokal turis mancanegara titip koper | Monday |
| 28 | Soekarno-Hatta closed Anak Krakatau eruption September 2026 ash flights | Risks |
| 29 | tarif Transjakarta 2026 Rp3.500 kartu uang elektronik turis | Payments |
| 30 | Jakarta International Seventh-day Adventist Church JISDAC Sabbath worship time Tebet | Saturday |
| 31 | tarif Transjakarta naik 1 Januari 2027 besaran | Payments |
| 32 | libur nasional cuti bersama Januari 2027 Isra Miraj tanggal | Risks |

## Findings by topic

Each finding lists what the sources said, any conflict, the conclusion, and confidence (High: a dated 2026 source from an authoritative publisher, no conflict; Medium: secondary or slightly conflicting; Low: one weak or old source).

### Entry

**Visa-free entry (search 3).** Travel sites agree Malaysians enter visa-free for up to 30 days under the ASEAN exemption, not extendable, with no work or business allowed; longer stays need a B1 e-VOA or C1 visa. Passport must be valid 6 months from arrival. No official Indonesian government page in results.
Sources: [Wego](https://blog.wego.com/malaysia-visa-free-travel/), [Trip.com](https://my.trip.com/guide/info/indonesia-visa.html), [Indonesia.travel](https://www.indonesia.travel/de/en/travel-ideas/culture/visa-free-for-169-countries-to-travel-to-indonesia), [Little Steps Asia](https://www.littlestepsasia.com/kuala-lumpur/play/staycations-and-travel/indonesia-travel-and-visa-rules-malaysians/).
Conclusion: plan correct. Confidence: Medium (consistent, but secondary sources).

**All Indonesia arrival card (search 1).** Free, one per person including children and infants, submitted at allindonesia.imigrasi.go.id. Sources agree it opens 72 hours before arrival; one says earlier submissions are refused. It replaces the old customs and health forms and is not a visa.
Sources: [Batam Immigration (official regional office)](https://batam.imigrasi.go.id/berita/2025/09/arrival-passengers-at-three-international-airports-and-ports-in-batam-are-required-to-declare-their-arrival-through-the-all-indonesia-application), [Wego](https://blog.wego.com/all-indonesia-arrival-card/), [The Star](https://www.thestar.com.my/lifestyle/travel/2025/09/03/fill-up-your-card-on-the-all-indonesia-app-before-you-arrive), [Trip.com](https://www.trip.com/guide/arrival/indonesia-arrival-card.html).
Conclusion: plan correct. For an 18:10 landing on 8 Jan, the window opens 18:10 on 5 Jan. Confidence: High.

### Airport

**Airport train (search 2).** Fare Rp70,000 airport to BNI City, Duri or Manggarai; Rp35,000 to Batu Ceper or Rawa Buaya. One guide gives Rp85,000 for BNI City; a December 2026 article mentions a promotional Rp85,000 fare on a Bogor-origin route. Last departure from the airport: 22:42, 22:57 (Bisnis, 2025) or "about 22:00–23:00" depending on source. The airport Skytrain runs 04:27–00:10 between terminals.
Sources: [Metro TV](https://www.metrotvnews.com/read/kELCn965-jadwal-rute-dan-tarif-lengkap-kereta-bandara-2026), [Jakarta Travel Guide](https://jakartatravelguide.com/jakarta-airport-train-guide/), [Bisnis](https://ekonomi.bisnis.com/read/20250924/98/1914389/cek-jadwal-kereta-bandara-dari-soekarno-hatta-operasional-pukul-0557-2257-wib), [Katadata](https://katadata.co.id/amp/berita/industri/6b10ead083b7d/warga-depokbogor-kini-bisa-ke-bandara-soetta-naik-commuter-line-ini-jadwalnya).
Conclusion: Rp70,000; the plan's "Rp70,000–85,000" range is kept. Last train is well after the planned ~19:15 boarding. Confidence: High for fare, Medium for last train.
Not verified: the plan's "pay by card at the machine".

**Taxi or Grab from the airport (search 22).** Grab prices are only shown in the app. An unofficial guide estimates Bluebird Rp200k–320k to Thamrin, 50–70 min at rush hour, and Grab 20–30% cheaper.
Source: [AirConnect (unofficial)](https://airconnect.live/es/airports/jakarta-airport-taxi-cost), [Grab airport rides](https://grab.com/global/airport-rides/soekarno-hatta-international-airport-cgk).
Conclusion: the plan's backup range Rp150k–350k is reasonable. Confidence: Low.

**Airport bus (found in search 29, not in the plan).** Transjabodetabek Blok M–Soekarno-Hatta costs Rp15,000 from 1 Sep 2026; Kalideres–airport is Rp2,000 at 05:00–07:00 and Rp3,500 after. Pays by e-money.
Sources: [Antara](https://megapolitan.antaranews.com/berita/542963/dki-tetapkan-tarif-transbandara-rute-blok-m-soetta-dari-rp3500-jadi-rp15-ribu), [CNBC Indonesia](https://www.cnbcindonesia.com/news/20260801061000-4-755630/tarif-transjakarta-blok-m-bandara-soetta-rp15000-berlaku-1-september).
Conclusion: a cheap alternative, but slower than the train on a Friday evening. Not added to the plan.

**Terminal (search 24).** AirAsia flights from Malaysia are listed at Terminal 2 (Indonesia AirAsia's domestic flights moved to 2E in Oct 2025). Malaysia Airlines is listed at T3 by one directory and T2 by another. The airline isn't recorded in the plan.
Sources: [What's New Indonesia](https://whatsnewindonesia.com/jakarta/soekarno-hatta-airport-terminal-and-airline-directory), [AirAsia newsroom](https://newsroom.airasia.com/news/2025/10/21/indonesia-airasia-relocates-all-domestic-flights-to-terminal-2e-at-soekarno-hatta-international-airport), [JAL airport guide](https://www.jal.co.jp/en/inter/airport/cgk/transit/).
Conclusion: check the e-ticket. Confidence: Low.

### Friday

**Nasi Goreng Kambing Kebon Sirih (search 12).** Grab's food guides: 10:00–01:00, at Jl. Kebon Sirih No. 3, Menteng. Liputan6: from 16:00 until sold out around 02:00–03:00. One directory says 24 hours (likely wrong). Another Grab article gives the address as Jl. Kebon Sirih Barat I No. 9.
Sources: [Grab night food guide](https://www.grab.com/id/food-blog/panduan-kuliner-malam-jakarta-12-spot-terbaik-jam-buka-cara-pesan-lewat-grab/), [Grab: half a century](https://www.grab.com/id/en/food-blog/nasi-goreng-kebon-sirih-resep-nasi-goreng-setengah-abad/), [Liputan6](https://www.liputan6.com/hot/read/4194016/12-kuliner-jakarta-pusat-malam-hari-terpopuler-enak-dan-murah), [The Jakarta Post (2015)](https://www.thejakartapost.com/news/2015/10/17/legendary-nasi-goreng-continues-draw-crowds).
Conclusion: plan said "until midnight"; changed to "about 10 am–1 am". 21:15 arrival is fine under every source. Confidence: Medium. Use the Google Maps pin in the plan, not either written address.

### Saturday

**Jakarta Central Church (search 14).** Meets Saturdays at Pacific Place, Mediterania Function Hall, Level P1, SCBD; services in English. Expat directory: one afternoon service, 2:30–5:30 pm. IndoIndians listing: 9:30 am and 2:30 pm. Contact: WhatsApp +62 87 868-888522, jakartacentralchurch.org.
Sources: [Expat.or.id](https://expat.or.id/orgs/jakartacentralchurch.html), [IndoIndians](https://www.indoindians.com/christian-church-services-for-english-speaking-communities-in-jakarta/).
Conclusion: the plan's 9:20 am start is not confirmed by either listing. Confidence: Low. Ask the church.

**JISDAC (search 30).** One directory: Gedung Pertemuan Advent, Jl. M.T. Haryono, Tebet; Sabbath School 11:30 am, fellowship lunch, youth service 2 pm; office 10 am–2 pm weekdays; contact jisdac@gmail.com, +62 21 835-6523. Wanderlog places an English congregation at Pacific Place instead (possibly confusing it with JCC).
Sources: [Expat.or.id](https://expat.or.id/orgs/jakartainternationalseventh-dayadventistchurch.html), [Wanderlog](https://wanderlog.com/place/details/11062908/jakarta-international-seventh-day-adventist-church).
Conclusion: backup details unconfirmed. Confidence: Low.

**National Museum (search 4).** From 1 Jan 2026: Rp50,000 general adult, Rp30,000 students; free for under-3s, over-60s, people with disabilities and orphans (nine groups free in total). Open Tue–Sun 08:00–20:00, closed Mondays and national holidays. An older 2024 schedule (Tue–Thu to 16:00) no longer applies. April 2026: no further price rise. No foreigner price published.
Sources: [CNN Indonesia](https://www.cnnindonesia.com/gaya-hidup/20260106121120-269-1314016/museum-nasional-gratiskan-tiket-masuk-untuk-9-kalangan-ini), [Industry.co.id](https://www.industry.co.id/read/147280/museum-nasional-indonesia-resmi-berlakukan-penyesuaian-harga-tiket-mulai-2026), [Koran Jakarta](https://koran-jakarta.com/2026-01-06/museum-mestinya-bersifat-edukatif-bukan-murni-komersial-tiket-rp50000-cukup-mahal/amp), [GNFI: Night at the Museum](https://www.goodnewsfromindonesia.id/2026/01/28/night-at-the-museum-nasional).
Conclusion: plan correct. Confidence: High (hours), Medium (foreigner price).

**Istiqlal Mosque (search 9).** Free guided tours for non-Muslims, registered at the information desk; one source says ~20 min tours with the last around 4:30 pm, another says half-hourly 30-min tours. Tours pause for the five daily prayers. Non-Muslims view the main hall from a balcony. Cover shoulders and knees; robes are provided. Hours conflict: one guide lists Mon–Fri 4 am–12 pm, Sat 4 am–11 pm and closed Sundays; another says open daily early to late. Official site eng.istiqlal.or.id was in results but not read.
Sources: [SilverKris](https://silverkris.singaporeair.com/guide/indonesia/cgk/do-jakarta/istiqlal-mosque/), [Wanderlog](https://wanderlog.com/place/details/973/istiqlal-mosque), [Routard](https://www.routard.com/fr/guide/asie/indonesie/java/jakarta/mosquee-istiqlal).
Conclusion: a Saturday visit is fine; arrive by about 4:15 pm for a tour. Confidence: Medium.

**Jakarta Cathedral (search 18).** The Cathedral Museum, on the balcony inside the church, is open Tue–Sat 10:00–16:00, Sun 12:30–16:00, closed Mondays and national holidays; free. It sometimes closes before major Catholic celebrations. Address Jl. Katedral No. 7B; nearest KRL Juanda (5–7 min walk), nearest MRT Bundaran HI.
Sources: [GNFI](https://www.goodnewsfromindonesia.id/2026/01/20/museum-katedral-jakarta-mengenal-ratusan-koleksi-sejarah-liturgi-katolik-di-indonesia), [Indonesia.travel](https://www.indonesia.travel/gb/en/travel-ideas/katedral-jakarta/).
Conclusion: **plan wrong.** "Open until 8 pm" changed: at 5 pm only the outside and grounds. Confidence: Medium.

**Monas (search 5).** Tower visits in two sessions, 08:00–16:00 and 19:00–22:00; closed Mondays unless a public holiday. Park area (older source): Tue–Fri 06:00–18:00, weekends to 22:00. Tickets only at the Monas counter, no online booking, cashless only: JakCard or a Bank DKI card. Tower (puncak) Rp24,000 adult. New JakCard Rp50,000 = Rp30,000 card + Rp20,000 balance. Hours change in Ramadan and on holidays.
Sources: [Gebrak (Dec 2026)](https://www.gebrak.id/2026/12/harga-tiket-monas-terbaru-2026-cek-cara-beli-dan-jam-bukanya-sebelum-berangkat.html), [Qoo10 news](https://www.qoo10.co.id/nasional/129928/panduan-terbaru-tiket-dan-jam-buka-monas-saat-pergantian-tahun-baru/), [Metro TV: visitors 2 Jan 2026](https://www.metrotvnews.com/read/KRXCQVrp-monas-dikunjungi-11748-orang-pada-2-januari-2026).
Conclusion: **plan wrong.** A 5:45 pm tower visit is in the 16:00–19:00 gap. Proposed fix: tower at 7 pm. With a Rp20,000 starting balance, one card needs a top-up for four people (4 × Rp24,000 = Rp96,000). Confidence: Medium (2026 source, but hours vary between sources).

### Sunday

**Car Free Day (search 23).** Sudirman–Thamrin moved to 05:30–09:00 in June 2026 (was 06:00–10:00). Cancelled at times for events (e.g. Jakarta Running Festival, 25 Oct 2026; a marathon on 14 Jun 2026).
Sources: [RRI](https://rri.co.id/nasional/2474707/jam-cfd-jakarta-berubah-catat-jadwal-terbaru-hbkb-per-7-juni-2026), [CNN Indonesia](https://www.cnnindonesia.com/nasional/20260508141341-20-1356553/pramono-majukan-jadwal-cfd-jakarta-bulan-depan-dimulai-pukul-0530/amp), [RRI: cancelled](https://rri.co.id/nasional/2491159/cfd-jakarta-ditiadakan-hari-ini-ini-rekayasa-lalin-yang-diberlakukan).
Conclusion: hours added to the plan. Confidence: Medium.

**KRL route to Bogor (search 15).** Since May 2022, Bogor-line trains don't serve Sudirman or Tanah Abang: passengers change at Manggarai. The red Bogor line runs via Jakarta Kota, Juanda, Gondangdia, Cikini, Manggarai. Gapeka 2026 added trips from Manggarai and Tebet for passengers heading to Sudirman. All Bogor-line trains are 12 cars from July 2026.
Sources: [Liputan6](https://www.liputan6.com/news/read/4973087/cek-perubahan-rute-krl-bogor-dan-bekasi), [Fortune IDN](https://www.fortuneidn.com/news/rute-krl-jabodetabek-00-z4fpb-jtrts9), [Bisnis: 12-car trains](https://ekonomi.bisnis.com/read/20260709/98/1986881/krl-bogor-line-seluruhnya-bakal-pakai-12-rangkaian-mulai-pekan-depan), [RCTI+](https://www.rctiplus.com/news/detail/okezone/5531512/kai-commuter-tambah-4-perjalanan-krl-bogor-line-usai-evaluasi-gapeka-2026).
Conclusion: plan's route works; boarding at Gondangdia or Cikini avoids the change (proposal, not applied). Journey time not found in sources; the plan's "about 1.5 hours" is unverified.

**KRL fare (search 20).** Rp3,000 for the first 25 km plus Rp1,000 per extra 10 km, unchanged through 2026 (government confirmed in July 2026; a fare rise is only "under study"). One quote mentions Rp3,500 without explanation.
Sources: [Fortune IDN (Dec 2026)](https://www.fortuneidn.com/news/jadwal-krl-jabodetabek-terbaru-per-desember-2026-d7w02-00-fykp7-yjykwr), [RRI](https://rri.co.id/bisnis/2556917/tarif-krl-dipastikan-tidak-naik-dirut-kai-bobby-itulah-tanda-negara-hadir), [Bisnis](https://ekonomi.bisnis.com/read/20260127/98/1947564/kabar-baik-tarif-krl-dipastikan-tidak-naik-tahun-ini).
Conclusion: about Rp6,000 each way (my estimate; distance not in sources). Plan's "under Rp20,000" is correct. Confidence: Medium.

**Bogor station works (search 19).** Platforms 6–8 closed 15 Apr–15 Jul 2026 for lengthening, reopened 15 Jul. Platforms 4–5 closed from 18 Jul 2026 for a canopy; a later report says all platforms now take 12-car trains.
Sources: [Investortrust](https://investortrust.id/business/100040/peron-6-8-stasiun-bogor-ditutup-90-hari-dampaknya-ada-penyesuaian-31-perjalanan-krl), [RCTI+: reopened](https://www.rctiplus.com/news/detail/inews/5429066/peron-jalur-6-8-stasiun-bogor-resmi-beroperasi--kini-bisa-layani-krl-12-gerbong), [RCTI+: platforms 4–5](https://www.rctiplus.com/news/detail/inews/5433054/kai-commuter-tutup-sementara-peron-4-dan-5-stasiun-bogor-untuk-pemasangan-kanopi), [RRI: all platforms](https://rri.co.id/bisnis/2602829/seluruh-peron-stasiun-bogor-resmi-melayani-krl-formasi-12-kereta).
Conclusion: no disruption expected in January. Confidence: Medium.

**Bogor Botanical Gardens (search 6).** Rp15,500 weekdays, Rp25,500 weekends, the same for foreigners; cars Rp50,000, motorcycles Rp5,000. Hours from the official site via Metro TV (Jan 2026): Mon–Fri 08:00–16:00; Sat, Sun and holidays 07:00–16:00. Other sources say 08:00–16:00 or 08:00–17:00 daily. Viva gives older prices (Rp16,000/26,500). No price rise in 2026 under PP 13/2026. One article's "Rp100,000 for foreigners" seems to refer to another attraction.
Sources: [Metro TV](https://www.metrotvnews.com/read/N9nCyqjp-menikmati-kuliner-dan-taman-tematik-di-kebun-raya-bogor), [Glints](https://glints.com/id/lowongan/kebun-raya-bogor/), [IDN Times](https://www.idntimes.com/travel/destination/tempat-wisata-di-bogor-untuk-libur-lebaran-2026-00-p3rq2-n4yskz/amp), [Metro TV: no increase](https://www.metrotvnews.com/read/NrWC8r8z-tak-ada-kenaikan-ini-harga-tiket-masuk-kebun-raya-cibodas), [Antara](https://megapolitan.antaranews.com/berita/534476/kebon-raya-cibodas-tarif-tiket-masuk-tetap-sama).
Conclusion: plan correct. Confidence: High. Not verified: e-scooter and bike hire.

**Whoosh to Bandung (search 25).** Jakarta–Bandung 40–45 min; Halim–Tegalluar Summarecon about 54 min (06:25–07:19 example). Dynamic pricing by time, occupancy and period; from Rp250,000 economy premium in holiday periods; Rp300,000 normal fare in an undated article; promotions up to 50% off. T-Shuttle Halim station–Halim airport every 15 min from 07:00, Rp40,000. 99.4% on time in H1 2026.
Sources: [CNBC Indonesia](https://www.cnbcindonesia.com/news/20260203142835-4-707776/tiket-whoosh-didiskon-gede-lagi-tarif-jakarta-bandung-cuma-segini), [Kontan](https://nasional.kontan.co.id/news/whoosh-beri-tarif-dinamis-rp-250-ribu-diskon-group-20-pada-libur-tahun-baru-islam), [Viva](https://www.viva.co.id/bisnis/1845360-whoosh-sudah-terkoneksi-ke-bandara-catat-jadwalnya), [Metro TV: punctuality](https://www.metrotvnews.com/read/KdZCAnx3-ketepatan-waktu-whoosh-capai-99-4-pada-semester-i-2026).
Conclusion: the plan's "Rp150,000–300,000" is low at the bottom end; Rp250,000–300,000 is more likely. Confidence: Medium.

### Monday

**By The Sea bag drop (searches 13, 27).** No official information found. One Akurat article quotes a Kuala Lumpur tourist praising a luggage-storage service there; Malaysians are said to arrive with suitcases for shopping. By The Sea opened 26 Aug 2022, run by Amantara (Agung Sedayu Group); local brands such as 3Mongkis, Bateeq, Sovlo, Bohopanna, Cosmonauts, Saturdays.
Sources: [Akurat](https://akurat.co/trend/899995/produk-lokal-indonesia-jadi-buruan-turis-mancanegara-di-by-the-sea), [Fimela](https://www.fimela.com/fashion/read/5053725/by-the-sea-pik-destinasi-terbaru-belanja-brand-fashion-lokal-favorit-di-tepi-laut), [Tatler Asia](https://www.tatlerasia.com/lifestyle/travel/discovering-indonesian-styles-at-by-the-sea-pik).
Conclusion: the service probably exists, but hours, cost, and whether it's at the west or east lobby are unconfirmed. Confidence: Low. The PopBox backup was not checked.

**Mangrove park, Angke Kapuk (search 10).** Weekdays 08:00–18:00, weekends and holidays 07:00–18:00 (an older source says to 17:00). Local tickets Rp30,000 weekday, Rp35,000 weekend (undated). Foreigners pay a different, unpublished rate; Traveloka resells from USD 23.50.
Sources: [Popbela](https://www.popbela.com/lifestyle/travel/taman-wisata-alam-mangrove-angke-kapuk-n3v01-00-3hqh1-9hfk9r), [HaiBunda (Jul 2026)](https://www.haibunda.com/parenting/20260721093739-61-394878/10-wisata-alam-jakarta-dan-sekitarnya-untuk-anak-agar-aktif-bergerak/amp), [Traveloka](https://www.traveloka.com/en-en/activities/indonesia/product/7713736699011), [Wahana News](https://tanjunglesung.wahananews.co/serba-serbi/cocok-untuk-staycation-berikut-harga-tiket-masuk-dan-penginapan-di-hutan-mangrove-pik-1KAasc3U6j/0).
Conclusion: Monday hours fine. Foreign price unknown: budgeted Rp35k–170k. Confidence: Medium (hours), Low (price).

**Pagi Sore PIK (searches 21, 26).** At Komplek Rukan Golf Island, Jl. Pantai Indah Kapuk, Jakarta 14460, the same area as By The Sea. Upscale Padang food (rendang, gulai tunjang, ayam pop); one review calls it overpriced. Pagi Sore founded 1973. A separate premium outlet, Kahyangan by Pagi Sore, is also in PIK. No hours found.
Sources: [Chope](https://www.chope.co/jakarta-restaurants/restaurant/pagi-sore-pik), [Indonesia Design](https://indonesiadesign.com/story/dining-out-of-the-ordinary), [Akurat](https://www.akurat.co/food/782911/rekomendasi-5-restoran-favorit-untuk-buka-puasa-di-pik).
Conclusion: plan's description correct; hours unverified. Confidence: Low.

**Pantjoran PIK (search 21).** About 07:00–23:00, free entry; prayer room; tenants keep their own hours (e.g. Ladybee Taiyaki 09:00–21:00; Din Tai Fung, unit D-02). Located in PIK 2, Kamal Muara.
Sources: [Orami (2024)](https://www.orami.co.id/magazine/pantjoran-pik), [Chope: Din Tai Fung](https://www.chope.co/jakarta-restaurants/restaurant/din-tai-fung-pantjoran-pik?lang=en_US), [The Smart Local](https://thesmartlocal.com/indonesia/pantjoran-pik-chinatown-jakarta).
Conclusion: plan correct. Confidence: Medium (2024 source).

### Payments and transport

**MRT and credit cards (search 8).** From 29 Jul 2026 (one source: 30 Jul) every MRT Jakarta gate accepts Visa and Mastercard contactless credit cards; no special card or top-up. Tap in and out with the same card; fare by distance, charged to the card. Bank Mandiri runs the acquiring; Maybank and BRI promote it.
Sources: [CNN Indonesia](https://www.cnnindonesia.com/ekonomi/20260729123029-92-1386137/bayar-mrt-kini-bisa-pakai-kartu-kredit), [Antara](https://megapolitan.antaranews.com/berita/542503/dki-dan-mrt-jakarta-perkenalkan-sistem-pembayaran-kartu-kredit-nirkontak), [Jawapos](https://www.jawapos.com/jabodetabek/2607290327/pramono-anung-sebut-naik-mrt-jakarta-kini-bisa-dengan-tap-kartu-kredit-mastercard-dan-visa), [Maybank Indonesia](https://www.maybank.co.id/en/Promotion/CreditCard/2026/08/11/06/28/Tap-To-Ride-MRT-Jakarta).
Conclusion: plan correct; the earlier VOI source was replaced with these. Foreign-issued cards not explicitly confirmed. Confidence: High (Medium for Malaysian cards).

**KRL payment (search 7).** Accepts Kartu Multi Trip, Indonesian bank e-money cards, C-Access QR, GoTransit, Access by KAI. QRIS Tap (phone tap at gates) launched Oct–Nov 2025 on KRL, MRT, LRT and Transjakarta, but works only with Indonesian apps that support it (e.g. Livin' by Mandiri). No source mentions credit cards on KRL.
Sources: [CNN Indonesia: QRIS Tap](https://www.cnnindonesia.com/ekonomi/20251030141609-78-1290129/bi-luncurkan-qris-tap-untuk-krl-mrt), [Katadata](https://katadata.co.id/amp/finansial/makro/690458aa882a9/naik-krl-lrt-dan-transjakarta-kini-bisa-pakai-qris-tap-begini-caranya/), [Tirto](https://tirto.id/pengalaman-menjajal-qris-tap-untuk-naik-krl-hk5p), [Investortrust](https://investortrust.id/national/59878/siap-sial-kai-commuter-mulai-terapkan-qris-tap-di-semester-ii-2025).
Conclusion: plan correct that an Indonesian e-money card is needed. Confidence: High.

**Transjakarta (searches 29, 31).** Rp3,500 flat since 2005. A rise from 1 Jan 2027 is confirmed (governor, 3 Dec 2026); the amount isn't announced. The city transport council recommended Rp5,000 (Transjakarta) and Rp10,000 (Transjabodetabek). MRT, LRT and Mikrotrans may follow. Free groups go from 15 to 21.
Sources: [Metro TV](https://www.metrotvnews.com/read/kWDCmYyM-tarif-transjakarta-naik-januari-2027-mrt-lrt-menyusul), [CNA Indonesia](https://www.cna.id/indonesia/tarif-transjakarta-naik-2027-lrt-transjabodetabek-51396), [Republika](https://ekonomi.republika.co.id/berita/tpghlx423/siapsiap-tarif-transjakarta-naik-per-1-januari-2027), [AFU](https://afu.id/ekonomi/beban-subsidi-membengkak-tarif-transjakarta-naik-1-januari-2027-dewan-transportasi-rp10-ribu-untuk-transjabodetabek).
Conclusion: the plan doesn't use Transjakarta; noted for anyone who does. Confidence: High (rise), Low (amount).

**Paying by QR from Malaysian apps (search 11).** The DuitNow–QRIS link launched commercially in May 2023 (pilot from 2022): Malaysians can scan Indonesian QRIS merchant codes with Malaysian apps. 29.7 million cross-border QR transactions in 2025. Per-transaction limit Rp10,000,000. MAE specifically wasn't mentioned in any result.
Sources: [Bank Negara Malaysia](https://www.bnm.gov.my/-/qrpay_launch_bnm_bi_en), [Bank Indonesia](https://www.bi.go.id/en/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/qris-antarnegara/default.aspx), [PayNet FAQ](https://knowledgebase.paynet.my/hc/en-us/articles/49748850759577-Frequently-Asked-Questions-FAQs), [SoyaCincau](https://soyacincau.com/2023/05/08/malaysian-ewallet-and-bank-app-users-can-now-scan-and-pay-in-indonesia-via-qris-qr-codes).
Conclusion: plan correct in principle; each person should check their app. Confidence: High (link), Low (MAE).

### Money

**Exchange rate (search 16).** Indonesian tax rate 9–15 Dec 2026: Rp4,428.95 per ringgit (Rp4,442.80 the week before). Rupiah Rp18,408 per USD on 11 Dec 2026; Xe: 1 MYR = 0.2419 USD on 9 Dec, so about Rp4,450 (my calculation). A Wise figure of ~Rp4,073 had no date and was not used.
Sources: [DDTC: tax rate](https://news.ddtc.co.id/data-alat/kurs-pajak/1824790/rupiah-makin-melemah-kurs-pajak-dolar-as-tembus-rp18407), [Kontan](https://pusatdata.kontan.co.id/news/kurs-rupiah-kembali-melemah-ke-atas-rp-18400-per-dolar-as-jumat-1112), [Katadata Databoks](https://databoks.katadata.co.id/en/market/statistics/32ec67c22c32882/rupiah-exchange-rate-weakens-to-idr-183876-per-us-dollar-friday-11-december-2026), [Xe](https://www.xe.com/currencycharts/?from=MYR&to=IDR).
Conclusion: plan's Rp4,350 changed to Rp4,430. Confidence: High.

### Risks

**Weather (search 17).** BMKG: Jakarta's rains began late Nov 2026, peaking in Feb 2027 for most of Java. The governor warned of extreme rainfall in North Jakarta. The rainy season's start was later than normal in 61% of zones, so timing may shift.
Sources: [CNN Indonesia: BMKG schedule](https://cnnindonesia.com/teknologi/20261202075833-641-1433930/kapan-puncak-musim-hujan-bmkg-ungkap-jadwalnya), [CNN Indonesia: North Jakarta](https://cnnindonesia.com/nasional/20261130095726-20-1433088/curah-hujan-di-jakut-ekstrem-pram-waspadai-banjir), [Koran Jakarta](https://koran-jakarta.com/2026-11-11/bmkg-puncak-musim-hujan-pada-desember-2026-hingga-februari-2027), [Investortrust](https://www.investortrust.id/national/121202/jakarta-waspada-hujan-ekstrem-kapasitas-pengendalian-banjir-dinilai-tertinggal).
Conclusion: expect rain; PIK on Monday is the most exposed. Confidence: Medium.

**Volcanic ash (search 28).** Anak Krakatau erupted late Fri 4 Sep 2026; ash closed Soekarno-Hatta from 01:30, extended to 09:30, on Sun 6 Sep. Halim and other airports also closed. Cancelled flights reported between 202 and 963 depending on outlet and time. Activity had been increasing since July. AirAsia resumed most flights by 8 Sep. No information found on later eruptions.
Sources: [The Jakarta Post](https://www.thejakartapost.com/indonesia/2026/09/06/soekarno-hatta-airport-suspends-flights-due-to-ash-from-anak-krakatau), [RRI](https://rri.co.id/en/national/2710031/mount-anak-krakatau-eruption-grounds-flights-and-closes-soekarno-hatta-airport), [Bernama](https://bernama.com/en/world/news.php?id=2603573), [SCMP](https://www.scmp.com/news/asia/southeast-asia/article/3366530/indonesias-anak-krakatoa-volcano-erupts-disrupting-flights-6-airports), [Malay Mail](https://www.malaymail.com/news/malaysia/2026/09/08/airasia-resumes-most-flights-disrupted-by-anak-krakatau-eruption/234415).
Conclusion: low probability but real; get insurance covering flight disruption. Confidence: High (event), unknown (future risk).

**Public holidays (search 32).** 2027 has 18 national holidays and 8 collective leave days (joint decree of 15 Sep 2026). January: New Year (Fri 1 Jan) and Isra Mi'raj (Tue 5 Jan). No collective leave in January. A second Isra Mi'raj falls on 26 Dec 2027.
Sources: [Katadata](https://katadata.co.id/berita/nasional/6aa8e58395888/pemerintah-umumkan-18-hari-libur-nasional-dan-8-cuti-bersama-2027-ini-daftarnya), [Kompas](https://nasional.kompas.com/read/2026/09/15/14232211/ini-daftar-lengkap-hari-libur-nasional-2027-beserta-jadwal-cuti-bersama), [Viva](https://www.viva.co.id/religi/1928796-ada-2-kali-libur-isra-miraj-di-2027-kok-bisa).
Conclusion: no holiday during the trip. Confidence: High.

## Not researched

- Bogor street food at Suryakencana; Jalan Sabang alternatives (Sate Sabang Pak Heri, Sate Lamongan Jaya Agung, Bubur Ayam Bang Roby)
- BNI City station to the residence, and residence check-in times
- PopBox lockers at Aloha PIK; Cove at Batavia opening time
- eSIM prices; Grab and Gojek fares beyond the airport (estimated from distance)
- Plug type: stated from general knowledge (Indonesia Type C/F, Malaysia Type G), not searched

## Changes made from this research

| File | Change |
| --- | --- |
| plan/itinerary.md, data/trip.yaml | Cathedral: "grounds only by 5 pm; museum 10 am–4 pm". Monas: tower sessions, flagged as closed at 5:45 pm. Kebon Sirih: "about 10 am–1 am". Car Free Day: 5:30–9 am |
| plan/money.md, data/trip.yaml | Exchange rate Rp4,350 → Rp4,430 |
| plan/getting-around.md | MRT card rule; e-money card options; Transjakarta fare rise |
| plan/sources.md | VOI link replaced with CNN Indonesia (29 Jul 2026) |
| plan/checks.md | New: verified table, costs, travel times, what to bring |
| todo.md | Five new tasks |

Proposed, then applied the same day at the owner's request: Saturday reorder (Monas tower at 7 pm); boarding the Bogor train at Gondangdia; budget changed to RM375–565 from the checked costs; Whoosh fare range updated.
