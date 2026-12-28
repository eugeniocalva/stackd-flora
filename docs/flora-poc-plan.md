# Stack'd Flora POC: plan

Status: approved 2026-12-22. FL-0 to FL-7 are built and installed on the owner's iPhone, where
most of it is still to be tried, see section 8. The look is in [flora-look.html](flora-look.html) (four static screens, light and dark).

Stack'd Flora is an iPhone app that keeps indoor and balcony plants alive. You register
your plants, measure the light where they stand, and get told which ones to check today.
Everything stays on the phone. There is no account.

**The idea that ties it together:** most apps remind you to *water*. Flora reminds you to
*check the soil*, asks "dry or still moist?", and learns from the answer. Overwatering is
the most common way houseplants die [1], and university guidance is explicit: do not
water by the calendar [2].

## 1. What the POC has to prove

| Question | We say yes when |
|---|---|
| Can an iPhone read light well enough? | It is within 25% of a lux meter, or at least in the right light band, in 9 of 10 readings |
| Are the reminders well timed? | By the second week, 7 of 10 checks find dry soil |
| Is adding a plant quick? | Under 30 seconds with a name, a spot and a pot |
| Is it safe to rely on? | Two weeks of real use with no lost data |

## 2. Decisions (owner, 2026-12-22)

| # | Decision |
|---|---|
| D1 | A real app, **iPhone only**. Builds go to TestFlight through GitHub, as Finance does |
| D2 | React, TypeScript and Capacitor, like Stack'd Trip. A small Swift plugin does light and weather |
| D3 | Plant data: about 150 care guides we write, plus open-data names that take their care from their genus |
| D4 | Collection, wishlist, ordered and past plants, with share cards. No accounts and no server |
| D5 | No photo AI. Finding a problem works by rules on the phone. Changed on 2026-12-25: Flora will [recognise plants by photo](photo-recognition-plan.md), on the phone only |
| D6 | For everyday owners. Collector fields are optional and out of the way |
| D7 | Indoor and balcony plants. Each spot is marked indoor or outdoor |

## 3. What we take from the apps you linked

| App | What it does well | What Flora does |
|---|---|---|
| **GrowSpot** [3] | Reads light with paper over the front camera, scores a plant against a spot, warns when it is a bad time to measure | Same method. We turn it round too: measure a spot, then see which of your plants and wishlist plants would live there |
| **Pollinator Patch** [4] | "Keep it alive": frost alerts, "skip watering, it rained", a check-in days after planting. Care is free | All three, plus a rescue plan when something looks wrong |
| **Rare plant tracker** (Reddit) | Not readable, see Q1. Closest match found: Cucullata and Leafolio [5][6], with wishlist, ordered and archived plants, price, seller and cuttings | The same statuses, and those fields in an optional Collector section |
| **Plant Passage** (Reddit) | Not readable, and no trace of it elsewhere. See Q1 | Weather-aware watering, designed from the other apps and university sources |

What people complain about elsewhere, and how we avoid it:

- **Planta** (4.8 stars, about 115,000 ratings) [7]: reviews say schedules ignore repeated
  snoozes, and a plant's type cannot be changed once added. In Flora, "still moist"
  changes the schedule, and everything about a plant can be edited.
- **GrowSpot**: the one written review is about hitting the paywall at the third plant.
  The POC has no limits, and I suggest care never sits behind a paywall later.

## 4. Features

### In the POC

| Area | What you can do |
|---|---|
| **Today** | See which plants to check, answer "dry" or "still moist", see weather alerts and new-plant check-ins |
| **Plants** | Add a plant from the library or by hand. Move it between At home, Wishlist, Ordered and Past. Keep dated photos, notes and a care history |
| **Library** | Search about 52,000 plant names offline. Filter by light, pet safety and difficulty |
| **Light** | Measure a spot, save it, see who would live there. Asks for a new reading when the season has changed |
| **Watering** | A date per plant that explains itself: "December +3 days, terracotta pot −2 days" |
| **Weather** | Frost and heat alerts for balcony plants, rain counted as watering, slower watering on short days |
| **Keep it alive** | Settling-in check-ins on days 3, 7, 14 and 30, a symptom check, rescue plans with follow-ups |
| **Share and backup** | A picture card of a plant or your wishlist, and a backup file with your data and photos |

### Suggested next, in this order

1. **Holiday mode:** a card for whoever waters while you are away.
2. **Home Screen widget:** today's checks. Finance already has the widget groundwork.
3. **Photo identification** with Pl@ntNet: free up to 500 a day, commercial use allowed [8].
   Needs a small server to protect the key.
4. **Grow-light mode** for the light meter, and cuttings tracked from their mother plant.
5. **Connecting with growers.** Apple requires filtering, reporting, blocking and published
   contact details for any user content [9], so this is a project of its own.

### Left out on purpose

- **Streaks and points for watering.** They reward the habit that kills plants.
- **A health score in percent.** A plant is "doing well", "to watch" or "needs help",
  always with the reason next to it.

## 5. How the hard parts work

### Watering

`days until next check = base × light × season × pot size × pot material × air × learned`

- **Base** comes from the care guide: 3 days for a plant that stands in water, 5 to keep moist,
  8 when the top 2 cm may dry, 11 for the top third, 18 to dry out. The rest are multipliers.
  Our guesses together stay between 0.4 and 2.5; what you taught Flora comes on top. Example:
  11 days × 1.3 (December in Italy) × 0.9 (heated rooms) × 0.8 (terracotta) = 10 days. The
  plant page shows each step in days.
- **Short days and heating** come from the phone's time zone, so Flora does not ask where you
  live. Every hour of daylight under 12 makes the wait 10% longer, 40% at most.
- **The direction of each factor is sourced** [2]: more light, heat and dry air shorten
  the wait; clay pots dry faster; oversized pots stay wet. **The numbers are my starting
  values.** No source publishes them, so the trial in FL-7 tunes them.
- **Learning:** "still moist" stretches the interval by 15% and asks again two days later or
  more. "It was bone dry" shortens it by 15%, and dry before the day makes it as short as it
  really was. Water without a look teaches nothing. The learned part stays between 0.5 and 2.
  A plant that moves to another spot or pot starts to learn again.
- **Rain on an open balcony** counts in proportion to the pot: a full soak is about 15% of
  the pot's depth, so 21 mm for a medium pot. A shower under 5 mm counts for nothing, because it
  wets only the top [24]. Rain counts once it has fallen, never from a forecast, only where you
  said it reaches the pots, and it never puts a check off by more than one wait.
- **Hot days outside** (32 °C or more [23]) dry a pot a third faster. Our own number.
- A check that rain or heat had a hand in teaches nothing about the pot.
- Due dates are worked out from the care history and never stored, the same way Finance
  never stores balances.

### Light reading

Apple does not open the iPhone's light sensor to ordinary apps; only approved research
studies get it [10]. So Flora uses the front camera as the meter:

1. Lay the phone where the plant will stand, with white printer paper over the camera.
2. The plugin reads aperture, exposure time and ISO for about two seconds and works out
   lux. No picture is taken or kept.
3. The result is a band, with the number beside it, always called an estimate.

| Band | Lux | Based on Maryland Extension [11] |
|---|---|---|
| Too dark | under 250 | under 25 foot-candles |
| Low | 250 to 1,000 | 25 to 100 |
| Medium | 1,000 to 5,000 | 100 to 500 |
| Bright | 5,000 to 10,000 | 500 to 1,000 |
| Direct sun | over 10,000 | over 1,000 |

Extension services disagree on these limits (Illinois puts "medium" at 150 foot-candles
[12]), so we use one source throughout. If the sun is low, the app says so and suggests
midday; it goes by the clock and the time zone, so it can be an hour off. A reading counts for
its season: until the days are three hours longer or shorter, and for a year at most. It does not promise a daily light total: one reading cannot give that honestly.

**This is the riskiest part, so it comes first (FL-0).** If the camera is not accurate
enough, we fall back to window direction and distance, plus typing in a lux meter value.

### Weather

- **Apple WeatherKit.** 500,000 calls a month are included in your developer membership,
  and it needs iOS 16 or later [13]. We must show Apple's Weather mark and source link.
- Open-Meteo is out: its free service does not allow commercial use [14].
- Only a location goes to Apple, rounded to about a kilometre. You type a town, or allow
  approximate location.
- **Apple does not allow keeping its weather.** So Flora has no weather history: each time it
  asks for the past 30 days and the next 10 again, and keeps only the last answer.
- **Cold:** a warning when a night gets within two degrees of what the care guide calls too cold,
  since a forecast is easily that far off. Most tropical houseplants already suffer below 10 °C
  [22], so where a guide says 16 °C for comfort, the warning still waits until 12 °C. Without care tips, only frost counts. "Some can stay out" lowers the limit of the plants you choose.
- **Heat:** a warning from 35 °C. Our own choice: at 32 °C it would come on every summer day.
- **One warning per cold spell or heat wave**, at 18:00 the evening before. Another comes only when
  more plants are in danger or it starts to freeze. Warnings for every night would be ignored.
- **Limit to know about:** without a server, alerts are planned from the last forecast the
  phone fetched. iOS refreshes apps in the background only when it chooses, so someone who
  has not opened Flora for days could miss a frost alert. The app will say this.

### Keep it alive

- **Settling in:** check-ins on days 3, 7, 14 and 30 after a plant arrives, moves or is repotted.
  Losing some leaves is normal then [31], and a new plant stays apart from the others for 30 days [29].
- **Symptom check:** what you see, where on the plant, wet or dry soil. The app combines
  this with what it knows (last watering, light, season) and names the likely cause. The
  soil question matters most, because overwatered plants look thirsty [15]. Which sign points
  to which cause follows the universities [25-31]; how much each sign counts is our own judgement.
- **Rescue plan:** three to five steps, with follow-ups until you mark it recovered or lost.
- **Past plants** keep their history and the cause, so you can see a pattern.

### Plant data

I counted what open data really holds, for 68 houseplant genera on Wikidata (public domain):

| | Species |
|---|---|
| Names | 35,475 |
| With a photo | 5,357 |
| With an English common name | 938 |
| With an Italian common name | 13 |

So open data gives us scientific names, not everyday ones. What the library holds instead:

- **150 care guides** written by us, each fact with its source: light, watering, humidity,
  lowest temperature, feeding, soil, toxicity and common problems. A test compares every
  rating and number with what the source gives. Where a source only describes care in words,
  the test checks that it covers the topic, and the value is our reading of it. How easy a
  plant is, is our own judgement.
- **130 genera with care**, so all 52,810 names have some, labelled "Care based on its
  genus". 21 genera have their own; the rest borrow the guide of a plant in the genus.
  Pet safety is judged for the whole genus, never borrowed.
- **Photos** from Wikimedia Commons and iNaturalist for the 150, only with licences that
  allow it, with a credits page like Stack'd Trip's.
- **Pet safety** from university and veterinary sources. ASPCA's well-known list may not be
  copied without written permission [16]. If we have no source, the app says "not known",
  never "safe".

Not used: Perenual (sells a commercial plan, but its terms forbid commercial use [17][18])
and Trefle (growth data for about 1.5% of species [19]).

### Reminders

One notification a day at a time you choose ("3 plants to check: Monstera, Snake plant,
Calathea"), plus frost and heat alerts the evening before. iOS holds at most 64 pending
notifications per app [20]. Stack'd Minimalist already solves this in `src/reminders.js`;
we reuse its approach.

## 6. Design

Flora keeps Finance's skeleton: the floating tab pill with a round + button, small
uppercase section labels, 20 px cards, Inter for text and Manrope for headings and figures,
and a dark theme on pure black. What changes:

| Token | Finance | Flora light | Flora dark |
|---|---|---|---|
| Page | `#f4f7f9` cool grey | `#f4f7f2` sage white | `#000000` |
| Card | `#ffffff` | `#ffffff` | `#121814` |
| Main action | `#111111` black | `#1f5c3a` leaf | `#8fd3a2` |
| Text | `#1a1e21` | `#17211b` | `#f1f5f1` |
| Water | – | `#2b5f9e` | `#8ab4f0` |
| Light | – | `#7d5300` | `#f0c060` |
| Alert | `#ef4444` red | `#a63f22` terracotta | `#f39a7d` |

- **Each colour has one job.** Green means act or good, blue is water, amber is light,
  terracotta is danger. An icon or word always says it too.
- **Your photos bring the colour.** Everything around them stays quiet.
- **Improvements over Finance:** tabs have names, cards are flat with a thin border instead
  of glass and shadow, and the + button is filled so it reads as the main action.
- Text is at least 4.5:1 on every background, measured. The one exception found, tertiary
  text on the dimmest green (4.4:1), is not allowed.

Tabs: **Today, Plants, Light, Library**, and **+** to add a plant.

## 7. How it is built

```
src/engine/     watering, light, weather, symptoms, reminders: plain functions, no screens
src/library/    guides, genera, names, photos, sources and the search
src/store/      state, saving, backup
src/native/     light and weather: the iPhone plugin, or a simulator in the browser
src/screens/    Today, Plants, Plant, Add, Light, Library, Symptoms, Settings
src/ui/         cards, rows, buttons, sheets, tab bar
plugins/stackd-flora/   the Swift plugin
```

- **Everything but light and weather runs in your PC's browser.** Those two get a simulator
  there, so every screen can be reviewed without a phone.
- **Saved as files, not browser storage.** iOS can clear a web view's storage; Finance
  learned that the hard way. Two files take turns: a save always goes into the older one, so
  the last good one is never touched, even if the phone switches off halfway. (Swapping in a
  new file, as first planned, is not safe with Capacitor's file plugin.) Files that cannot be
  read, or come from a newer Flora, are never saved over. The FL-0 light log still sits in the
  iPhone's app settings (UserDefaults).
- **Main records:** plant, spot, light reading, care event, rescue plan.
- **Swift Package Manager, not CocoaPods.** CocoaPods stopped taking new versions on
  2 December 2026 [21], and Capacitor 9 already defaults to Swift packages. Finance's
  TestFlight workflow needs small changes for this.
- **Versions checked today:** Capacitor 9.2, React 19.3, Vite 8.4, TypeScript 7.1.

## 8. Phases

Each phase ends with something you can try. FL-0 and FL-1 do not depend on each other.

| Phase | What you get | Done when |
|---|---|---|
| **FL-0 Light experiment** | The app shell in the new look, on your iPhone, with a raw light screen | 30 readings against a lux meter in at least 3 spots. Then we decide: go or fall back |
| **FL-1 Plant library** | 150 guides, genus guides, 52,000 names, search | Every guide passes the source check. You spot-check the plants you own |
| **FL-2 Your plants** | Add, edit, photos, spots, wishlist, collector details | Data survives closing the app, a restart and an update |
| **FL-3 Watering and Today** | Checks, learning, "why this date", the daily reminder | Engine tests cover every factor. A reminder arrives on a locked phone |
| **FL-4 Light** | Guided reading, saved spots, "Who would live here" | The right band in 9 of 10 readings on your phone |
| **FL-5 Weather** | Frost, heat, rain, short days | Alerts are right on replayed frost, heat and rain weeks, and on your real balcony |
| **FL-6 Keep it alive** | Settling in, symptom check, rescue plans, past plants | Each common problem leads to the right cause in tests |
| **FL-7 Trial** | Share cards, backup, accessibility pass, security review, TestFlight build | Two weeks with your real plants, checked against section 1 |

Tests: engine rules in Vitest, whole flows in Playwright at iPhone size, and a short
checklist on the phone for camera, notifications and weather.

**FL-0 so far (2026-12-22)**

- Built: the four tabs in the new look, the light screen, the Swift light meter, the score
  and the GitHub builds. In a browser, a pretend light meter stands in for the camera.
- Public at [eugeniocalva/stackd-flora](https://github.com/eugeniocalva/stackd-flora). The
  Swift part compiles there, and the app opens on a simulated iPhone.
- Left: your Apple steps and the 30 readings with a lux meter, both in
  [testflight.md](testflight.md). Only a real iPhone can show whether the light meter works.

**FL-1 so far (2026-12-22)**

- Built: search by everyday, older and scientific names, help with typos, three filters, a
  page per plant with its photo and sources, and a page with all credits.
- 71 of the 150 plants are toxic to pets, 58 are safe, 3 have spines that hurt. For 2 the
  sources disagree, and the guide says who says what. For 16 we found no source.
- "Hard to kill" means: easy, happy to dry out, and not in need of humid air. 41 plants fit.
- The guides are plain files in `src/library/`, to be edited by hand. `library.test.ts` checks
  them against `evidence.json`, a short record of the ratings and numbers in each source.
- Left: your spot-check of the plants you own.

**FL-2 so far (2026-12-22)**

- Built: add a plant from the library or by hand. With a spot and a pot that is six taps and
  one search word. Lists for At home (by spot), Wishlist, Ordered and Past. A page per plant with
  dated photos, notes, its care and optional collector details. Everything can be edited, also
  the kind of plant.
- Only a name is required. A scientific name typed by hand finds its guide, also under the older
  name on many labels: "Sansevieria trifasciata" is the snake plant.
- Photos come from the iPhone's own menu (take one or choose), so Flora never sees the photo
  library. They are made smaller, and the place they were taken is removed.
- A change shows only once it is saved. On a full phone Flora says so and keeps what you typed.
- Left: a real iPhone, see [testflight.md](testflight.md). GitHub's pretend iPhone checks that
  plants survive closing, updating and restarting: they do.
- For the security review in FL-7: `npm audit` warns about `plist`, which Capacitor's build tool
  uses. It is not in the app, and the fix would force another version of that tool.

**FL-3 so far (2026-12-22)**

- Built: the Today tab with the plants to check, what you did today and what comes next. The
  question fits the plant: a finger, a stick, the saucer, the leaves of an air plant, or the tank
  of a self-watering pot. "It was bone dry" and "On another day" are one tap away.
- The plant page shows the next check, why that day, and a history that can be corrected.
- A plant with no known watering is checked on the first day. Without care tips it is treated
  like most houseplants: 8 days.
- In a test household of 600 plants whose soil dries up to 40% sooner or 65% later than we guess,
  8 of 10 checks find dry soil after the first week. Without learning it is 6 of 10. The numbers
  of that household are made up too, so only the trial in FL-7 can prove it.
- Reminder: silent, once a day, at 09:00 unless you change it, planned up to 90 days ahead. If
  nothing new is due, it comes back every third day.
- After a flight the reminder keeps the old time until Flora is opened.
- Left: a reminder on a locked iPhone, see [testflight.md](testflight.md).

**FL-4 so far (2026-12-22)**

- **Built before the FL-0 verdict.** Nobody has compared the camera with a lux meter yet, so every
  reading says it is a rough guide. If the camera turns out too far off, the spots, the "who would
  live here" list and the watering rule stay; only the way to get a reading changes.
- Built: the Light tab with your spots, a guided reading, and a page per spot with its light, the
  plants there and those that would live there: wishlist, ordered, and plants that stand
  elsewhere. Below that, easy plants from the library for that light.
- A plant's page shows the light of its spot next to what the plant wants, and the reason
  "Low light where it stands" in its next check.
- A reading from another season no longer changes the watering days, and Flora asks for a new one.
- The comparison with a lux meter moved to its own page, at the bottom of the Light tab. Its
  readings adjust all later ones on the same iPhone model. Saved ones keep their number.
- Left: the right band in 9 of 10 readings on your phone, see [testflight.md](testflight.md).

**FL-5 so far (2026-12-23)**

- Built: a Weather page with your town, the coming week, the warnings and "Does rain reach the
  pots?"; a card on Today when a cold night or heat is near, with the plants concerned; "Hot
  days" and "Rain" among the reasons on a plant's page; "Too cold now" on the page of a spot outside.
- The rules are tested on made-up frost, heat and rain weeks, not on recorded ones. **No real
  weather has reached Flora yet:** that needs the App ID with WeatherKit and a real iPhone.
- The iPhone part compiles for a real iPhone (2026-12-23), but it has not run on one yet.
- The place you choose also makes the length of the days exact, instead of guessed from the time zone.
- Left: your real balcony, see [testflight.md](testflight.md).

**FL-6 so far (2026-12-23)**

- Built: "Something is wrong" on a plant's page, with 19 signs and 19 causes; a rescue plan of two
  to five steps for each cause, with days to look again; check-ins on Today for new plants and
  those with a plan; "What was the likely cause?" for a plant that died, and a line on the Past
  list when the same cause comes back.
- 31 textbook cases lead to the right cause in tests. They are written from the sources' own
  descriptions, so they do not show how often Flora is right about real, sick plants.
- Flora says "Most likely" only when one cause stands out. Without the soil it never does so for
  too much or too little water.
- "Where on the plant" became three groups of signs: leaves, stems, and what sits on it. That
  older, lower leaves turn yellow first with too much water [26] is not asked yet.
- "Doing well" is not shown: a plant without a plan has no mark, because Flora cannot know.
- A new pot of the same size and material is not noticed, so it starts no check-ins.
- The days between looks are ours, except for spider mites (10) and scale (21) [29].

**FL-7 so far (2026-12-23)**

- Built: a picture card of a plant and of your wishlist; a backup in one file, and restoring it;
  "Checks at the right time" on Today, which counts the goal of section 1 (dry soil in 7 of 10
  checks) over the last 14 days, from ten checks on.
- A card shows the name, the kind of plant, your own photo and the month it came home. Never its
  spot, price, seller or notes. Library photos are left out, because they belong to others.
- A backup holds plants, spots, photos and the light log. It is not encrypted, and the app says so.
  The reminder and the place for the weather are not in it.
- Restoring replaces everything. The whole file is checked first: one that is cut off, changed or
  from a newer Flora changes nothing, and neither does a full phone.
- There is no Settings screen: the backup is at the end of Plants, the reminder and the weather are on Today.
- Text follows the size set on the iPhone, up to 160%. Beyond that, words no longer fit a small iPhone.
- A simulated iPhone passed all three things that a browser cannot show (2026-12-23): a card and a whole
  backup for the share sheet, larger text, and the content policy. A real iPhone still has to.
- The first build, 0.1.0 (3), went to TestFlight on 2026-12-23. Still to do: the rest of
  [what only a real iPhone can show](testflight.md#what-only-a-real-iphone-can-show), and the two weeks.

**Motion inside the app (2026-12-27)**

- The owner asked what Flora could learn from a designer's five tips on motion, and chose four changes. Three are in the app:
  - A closed sheet slides down instead of vanishing.
  - On Today, the next question and the note about your answer fade in, together.
  - Buttons, tabs and filters go in to 96% and spring back. The plants suggested from a photo arrive
    40 ms apart.
- Everything takes 200 to 300 ms and stops softly. Only a closing sheet speeds up as it leaves. With
  Reduce Motion none of it moves.
- Left alone on purpose: other lists, because rows that arrive one by one slow down what you do every
  day, and the opening.
- Tried and dropped: letting the rows on Today glide to their new places. For a moment that left an
  empty white card.
- The fourth, a page that slides in from the right and back out again, was built with the browser's View
  Transitions and taken out again on 2026-12-28. In WebKit on GitHub 17 tests failed, nearly all
  because the page process ended at a picture taken after a slide. The cause is not known. It is in the
  history of the branch `motion` (8fc32a2). Pages change at once, as before.
- On the pretend iPhone, adding a plant twice gave no result for 40 minutes, once with the slide and once
  without. The check now says how far the app is and what keeps the Mac busy. In the next run the Mac was
  slow again while Flora was not open yet, and adding a plant took 15 seconds. So it was probably the Mac.
- `src/ui/Dialog.tsx` slides the sheets, and `src/styles/app.css` has the rest. `tests/e2e/motion.spec.ts`
  checks it. It is on TestFlight since 2026-12-28, as 0.1.0 (6). The owner installed it that day, and
  their plants and photos were still there. How it moves on a real iPhone is still to be seen.

**Logo and opening (2026-12-23)**

- The logo is Stack'd Finance's stack, with a plant where Finance has its arrow. The icon comes in
  green, dark and tinted.
- The opening follows Finance's: logo and name on one line, then a fade into the app. In between, a
  bud comes out of the ground and opens two leaves. That takes about 1.4 seconds in all. With Reduce
  Motion the plant is there at once, and only the fades stay.
- The name is a shape (Manrope 800), not text. As text it changed its weight and width the moment its
  font arrived, which the owner noticed. For the same reason the app only appears once its fonts are there.
- The logo fades before the page does, so it never lies over the app's own text.
- Finance's page is always black. Flora's follows light and dark, because it has no theme of its own
  that could differ from the iPhone's, so nothing flashes and the clock stays readable.
- `node tools/icons.mjs` draws the icons and Apple's launch picture from the same two drawings the app uses.
- One new package: `@capacitor/splash-screen` (Capacitor's own, MIT), which keeps Apple's launch
  picture up until the page is drawn. `npm audit --omit=dev` finds nothing in it.
- GitHub's simulated iPhone films the opening (`opening-light.mp4` and `opening-dark.mp4` with the
  pictures of the run). The first films showed the plant growing smoothly and the logo in exactly the
  same place in Apple's picture and in the page, and two faults. Both only show when the start is slow:
  - Apple's picture left by itself after 8 seconds, before the page was drawn. It now stays until the
    page asks for it to go, as in Finance.
  - iOS showed its first picture without the logo, on white, probably because the picture was as large
    as the screen: others report the same. It is now only the logo (12 KB), in the middle of the
    page's own colour, and the logo has the same size on every iPhone.
- The next films (2026-12-23) showed both faults gone, in light and dark: the logo is there while the app
  zooms open and does not move until the plant grows, even when the start takes 13 seconds.
- Left as it is: in light, the green is a touch stronger in iOS's first picture and settles within a
  quarter of a second. iOS shows that picture without converting its colours for the wide-colour
  screen (the numbers in the film fit exactly). Others report the same since iOS 18. Colours made to
  hide it would be wrong again as soon as Apple corrects it.
- In the run with the first films, a test photo never appeared in the form for a new plant. That Mac took
  minutes to start the app. The same photo code passed in the next run, so the slow Mac was very likely
  the reason. The check now says where a photo gets stuck.

**Looked over again before the first TestFlight build (2026-12-23)**

- **Save Image** in the share sheet needs a permission text, and Flora had none. Other developers report
  that iOS ends the app there. The text is in now, for adding only, and the build stops without it.
- A double tap hit whatever had taken the place of the first tap. An answer in Today was saved, but the
  plant's page opened too; "Delete this plant" asked, and the question vanished again. Nothing was lost.
  The second tap now counts for nothing when something else lies there (`src/ui/secondTap.ts`). A test
  in the iPhone's browser engine showed this by chance; the tests now double tap as a thumb does.
- The light meter only asked for a wide camera in front. Apple describes the one in
  [iPhone 17 and iPhone Air](https://developer.apple.com/videos/play/wwdc2026/341/) as ultra wide, and does
  not say whether it also answers to the old name. Flora now takes whichever there is.
- Left alone, Flora does next to nothing: about 3 ms of work per second, no timers, and the same 12 MB of
  memory on every tab (measured in Chromium). So it is not what made GitHub's Mac give up, twice, during
  the check on a simulated iPhone. The same version had passed that check before.
- The Apple key is only read by the TestFlight workflow, which only starts by hand. It reaches the disk
  after all packages are installed and tested, and is removed at the end. No encryption of its own.

**Deep test and fixes (2026-12-24)**

- Tested like Stack'd Finance 1.5: 55 criteria, 27 flaws, all fixed (1 high, 9 medium, 17 low). The
  report itself is not in this repository.
- The serious one: when the plants could not be read, nothing led to a backup. Now that message does.
- Flora now asks before a spot with readings, a check or a comparison goes. Ending a rescue plan and
  letting plants stay out in the cold can be undone, and you choose which plants stay out.
- A light reading and ticked symptoms wait up to 12 hours while Flora is open (`src/ui/useKept.ts`).
- The running night counts until 10 in the morning. When the weather's place is more than three hours
  away from the iPhone's clock, its own days and nights are used. The warning still comes at 18:00 on
  the iPhone's clock.
- "Bone dry" shortens the wait only if you looked at about the time Flora asked for. A plant that comes
  back, or whose spot moves outdoors, starts learning again.
- Names end at 80 letters. The place for the weather can be removed.
- Security: no new requests, permissions or packages. A backup restored over plants that cannot be read
  goes through the same checks as any other, and plants of a newer Flora are never replaced.
- 588 unit tests and 119 app tests in each setup pass; 14 unit tests and 18 app tests are new. On GitHub
  they pass in the iPhone's browser engine too, and the simulated iPhone kept a plant and its photo
  after an update.
- Build 0.1.0 (4) with these fixes went to TestFlight on 2026-12-25. The owner installed it over build 3:
  their plants and photos were still there.

**Security review for FL-7 (2026-12-23)**

- No secrets or private details in the files. The signing secrets are only read by the TestFlight
  workflow, which only starts by hand.
- A backup comes from outside the app, so every value is checked, ids cannot lead to another folder,
  pictures must be JPEG, and unknown fields are dropped.
- The finished app has a content policy: it loads and runs only what is inside it.
- `npm audit`: nothing in the packages inside the app. Capacitor's build tool uses `plist`, which has
  a known weakness (it can crash on a malicious file). It only reads our own files, and the offered fix is
  a far older version of that tool, so it stays until Capacitor updates it.
- Accepted: a backup can be read by anyone who has it.

## 9. Risks

| Risk | What we do |
|---|---|
| The camera is not accurate enough | Tested first, with a fallback ready |
| iPhone models read differently | Calibrate on yours; other models show "not calibrated" until tested |
| A care guide is wrong | Sources on every fact, and "Report a mistake" on each guide |
| Someone relies on a frost alert that never came | Say plainly when the forecast is old. A server later removes the limit |

## 10. Questions for you

Q1 is the one only you can answer. For the others, I go with the default unless you say
otherwise. Q2 is settled: the repository is public, all rights reserved.

| # | Question | Default |
|---|---|---|
| **Q1** | Reddit blocks me, so I could not read your three threads. What did you like in the rare plant tracker and in Plant Passage? A few screenshots would do | I use the closest apps I could read |
| Q3 | Which iPhone and iOS version do you use? | iOS 17 or later |
| Q4 | Which languages? | English in the POC, with all text ready to translate |
| Q5 | Which plants do you own? You spot-check their guides, and they go into the trial | The most common houseplants |
| Q6 | Do you have, or will you get, a lux meter? | Yes. Without one we can only compare spots with each other |
| Q7 | When should the daily reminder come? | 09:00, changeable |
| Q8 | How will it earn money later? | Nothing in the POC. Later a one-time unlock like Finance, never for care |
| Q9 | Should we ask ASPCA for permission to use its list? | Not for the POC |
| Q10 | Is the name "Stack'd Flora" final? | Yes, but we check the App Store for clashes first |

## 11. Sources

Read on 2026-12-22, except number 20, where I only saw a search summary. The sources of the care
guides are in `src/library/sources.ts`, and in the app under Library > Photos and sources.

1. [Maryland Extension: ways to kill a houseplant](https://marylandgrows.umd.edu/2021/01/22/top-10-ways-to-kill-a-houseplant/)
2. [UConn: houseplant watering recommendations](https://homegarden.cahnr.uconn.edu/factsheets/houseplant-watering-recommendations)
3. [GrowSpot on the App Store](https://apps.apple.com/us/app/growspot-plant-care-light/id6780212433)
4. [Pollinator Patch](https://www.thepollinatorpatchgarden.com/) and its [care page](https://www.thepollinatorpatchgarden.com/care)
5. [Cucullata](https://cucullata.com/?lang=en)
6. [Leafolio](https://leafolio.app/)
7. [Planta on the App Store](https://apps.apple.com/us/app/planta-plant-garden-care/id1410126781). The reviews shown date from 2021 and 2024
8. [Pl@ntNet API pricing](https://my.plantnet.org/pricing)
9. [App Review Guidelines, 1.2](https://developer.apple.com/app-store/review/guidelines/)
10. [Apple: SensorKit access](https://developer.apple.com/documentation/sensorkit/configuring-your-project-for-sensor-reading.md)
11. [Maryland Extension: natural lighting for indoor plants](https://extension.umd.edu/resource/natural-lighting-indoor-plants)
12. [Illinois Extension: houseplant lighting](https://extension.illinois.edu/houseplants/lighting)
13. [Apple WeatherKit](https://developer.apple.com/weatherkit/)
14. [Open-Meteo terms](https://open-meteo.com/en/terms)
15. [Maryland Extension: overwatered indoor plants](https://extension.umd.edu/resource/overwatered-indoor-plants)
16. [ASPCA legal information](https://www.aspca.org/about-us/legal-information)
17. [Perenual API pricing](https://perenual.com/subscription-api-pricing)
18. [Perenual terms of service](https://perenual.com/terms-of-service)
19. [Trefle](https://trefle.io/). The 1.5% is read from the order of figures on its home page
20. [Apple forums: 64 pending notifications](https://developer.apple.com/forums/thread/811171)
21. [RevenueCat: CocoaPods to Swift Package Manager](https://www.revenuecat.com/docs/sdk-guides/capacitor-cocoapods-to-spm-migration)
22. University of Minnesota Extension, [Bringing houseplants in for winter](https://extension.umn.edu/bringing-houseplants-in-for-winter)
23. Kansas State Extension, [heat stress in the garden](https://www.ksre.k-state.edu/news-and-publications/news/stories/2025/07/horticulture-garden-heat-stress.html)
24. RHS, [How to water containers](https://www.rhs.org.uk/container-gardening/how-to-water-containers)
25. University of Maryland Extension, [Diagnose indoor plant problems](https://extension.umd.edu/resource/diagnose-indoor-plant-problems)
26. University of Maryland Extension, [Overwatered indoor plants](https://extension.umd.edu/resource/overwatered-indoor-plants)
27. University of Maryland Extension, [Fertilizer toxicity](https://extension.umd.edu/resource/fertilizer-toxicity-or-high-soluble-salts-indoor-plants)
28. University of Wisconsin, [Root rots on houseplants](https://pddc.wisc.edu/?p=24941)
29. University of Kentucky, [Houseplant insect control](https://entomology.mgcafe.uky.edu/ef406)
30. University of Illinois Extension, [Houseplant troubleshooting](https://extension.illinois.edu/houseplants/troubleshooting)
31. University of Missouri, [Houseplant acclimatization](https://ipm.missouri.edu/meg/2016/11/Houseplant_Acclimatization)
