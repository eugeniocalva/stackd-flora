# Stack'd Flora

An iPhone app that keeps indoor and balcony plants alive. You register your plants, measure the
light where they stand, and get told which ones to check today. Everything stays on the phone, and
there is no account.

> **Not open source.** © 2026 Stack'd Development Studio. All rights reserved. No licence to use,
> copy or redistribute the code is granted.
>
> The fonts in `src/fonts/` are not ours: Inter (© 2016 The Inter Project Authors) and Manrope
> (© 2019 The Manrope Project Authors), both under the
> [SIL Open Font License](https://openfontlicense.org).
>
> The plant model in `public/recognise/` is Iris 9 by brunopaiva15, under CC BY 4.0, and it runs on Google's LiteRT, under
> Apache 2.0. What we changed is in `public/recognise/LICENCES.txt`.
>
> The plant photos in `public/plants/` are not ours either. Each keeps its own Creative Commons
> licence or is in the public domain. They were cropped and made smaller. Authors, licences and links
> are in `src/library/photos.json`, and in the app under Library > Photos and sources. The plant names
> come from [Wikidata](https://www.wikidata.org/) (CC0).

**Now: FL-7**, picture cards to share, a backup, and a count of how well timed the checks are. Before
it came **FL-6**, what is wrong with a plant and how to rescue it, **FL-5**, cold nights, heat and rain for plants outside, **FL-4**, the light in each of your
spots and who would live there, **FL-3**, which soil to check each day, with a reminder, **FL-2**, your own plants with their spots, photos
and notes, **FL-1**, a library with 150 care guides and 52,000 names, and **FL-0**, an experiment to
find out whether an iPhone camera can measure light well enough. Everything else is still a plan:
[docs/flora-poc-plan.md](docs/flora-poc-plan.md).

## Run it

```
npm install
npm run dev
```

Open http://localhost:5190. A browser cannot measure light and gets no weather from Apple, so there you choose a pretend place
and a pretend sky.
Plants you add there stay in that browser.

| Command | What it does |
|---|---|
| `npm test` | Tests the light maths, the measuring steps, saving, the search, and the care guides against their sources |
| `npm run test:e2e` | Builds the app and tries it at two iPhone sizes. Needs `npx playwright install chromium` once |
| `npm run lint` | Checks the code style |
| `node tools/icons.mjs` | Redraws the app icons from `public/icon.svg` and the launch pictures from `index.html` |

## On the iPhone

See [docs/testflight.md](docs/testflight.md). Do not run `npx cap sync` on Windows: it needs a kind
of link that Windows refuses. GitHub's Macs run it for every build.

## Where things are

```
src/engine/            your plants, light maths and the score: plain functions, no screens
src/library/           care guides, plant names, photo credits, sources and the search
src/native/            what the iPhone does itself (light, weather, sharing, text size), or a stand-in in the browser
src/store/             what is saved on the phone: plants, photos and light readings
src/screens/, src/ui/  screens and their parts
src/text/en.ts         every word the app shows
plugins/stackd-flora/  the Swift light meter
ios/                   the Xcode project
tests/e2e/             whole flows at iPhone size
tests/iphone/          adds a plant on GitHub's pretend iPhone and looks for it after a restart
```
