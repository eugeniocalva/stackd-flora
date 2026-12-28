# Flora on your iPhone

Flora is built on GitHub's Macs, because Apple's tools do not run on Windows. The app compiles there
and opens on a simulated iPhone. The first build, 0.1.0 (3), went to TestFlight on 23 December 2026,
and 0.1.0 (4) on 25 December. 0.1.0 (5), the first that recognises plants by photo, followed the same day,
and 0.1.0 (6), with motion inside the app, on 28 December.

- Name under the icon: **Flora**
- Bundle ID: `com.stackd.flora`, permanent once a build is uploaded
- Version: `version` in `package.json`. The build number is the number of the workflow run

## Once

All done. This is how it was set up.

1. **GitHub repository.** Done: [eugeniocalva/stackd-flora](https://github.com/eugeniocalva/stackd-flora).
   Two checks there need nothing from Apple: *Check* runs all tests on every push. *iPhone* runs when
   the iPhone part changes: it compiles the app, opens it on a pretend iPhone, adds a plant with a
   photo, and looks for it again after closing, updating and restarting. Both should be green
   before you make a build.
2. **App ID.** In [Apple's developer portal](https://developer.apple.com/account/resources/identifiers/list),
   Identifiers > + > App IDs > App, with the bundle ID above ("Explicit"). Tick WeatherKit twice:
   once in the Capabilities tab and once in the App Services tab. Apple
   [needs both](https://developer.apple.com/help/account/services/weatherkit). Without it
   the build stops, because Flora would get no weather.
3. **App record.** In App Store Connect, Apps > + > New App: iOS, name Stack'd Flora, the bundle
   ID above, any SKU. The name must be free in the whole App Store. If it is taken, add a word;
   the name under the icon stays Flora.
4. **Secrets.** In the GitHub repository, Settings > Secrets and variables > Actions, add the
   three values Stack'd Finance uses: `APPSTORE_API_KEY_ID`, `APPSTORE_API_ISSUER_ID` and
   `APPSTORE_API_KEY_P8` (the whole file). GitHub never shows a saved secret again, and Apple
   offers the `.p8` file for download only once. If you no longer have it, make a new key with
   the Admin role in App Store Connect > Users and Access > Integrations.
5. **Encryption.** `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist`, because Flora has
   no encryption of its own. That is your declaration to Apple, so check that you agree.

## Each build

1. Actions > iOS to TestFlight > Run workflow, with **upload** off. It builds, signs and checks
   the app, and sends nothing to TestFlight.
2. If that is green, run it again with **upload** on. The build shows up in App Store Connect >
   TestFlight within the hour. An internal group with automatic distribution gets it by itself.

If a run stops after 15 minutes with "The job was not acquired by Runner", GitHub had no free Mac.
Nothing was built and nothing is wrong with the app: open the run and choose Re-run jobs. In December
2026 this happens often. "The hosted runner lost communication with the server" means that the Mac
itself gave up halfway, most likely under the simulated iPhone: run it again too.

A build stops opening 90 days after its upload.

## The experiment: 30 readings

You need a lux meter and one sheet of white printer paper. Use the same sheet, and the same phone
case, for every reading.

1. Pick at least 3 spots, and spread the readings from a dark corner to direct sun: about six in
   each light band. The page **Compare with a lux meter** on the Light tab counts them.
2. Set the meter to **lux**, not fc. If its display says ×10 or ×100, type the whole number.
3. Lay the phone flat, screen up, with the meter beside it at the same height. Cover the front
   camera with the paper. The meter stays uncovered.
4. Tap Measure light and step back. When the phone buzzes, read the meter and type its number.
5. If Flora says the light kept changing, tap **Throw this reading away** and measure again.

After 30 readings that page gives the verdict. 9 in 10 must be within 25% of the meter or in
the right band. Then tap **Share the log** and send me the text: it holds the raw camera numbers,
so I can try a better formula without you measuring again.

## What only a real iPhone can show

Your plants:

- **Take Photo** opens the camera, and the photo arrives upright. Photos you already have work too,
  also several at once.
- While you type, the keyboard does not cover the field, and **Save** stays in reach.
- After a restart of the iPhone, your plants and photos are still there. After a new TestFlight build
  they are: seen on 25 December 2026 with build 4, and on 28 December with build 6.
- Adding a plant with its name, spot and pot takes under 30 seconds. Please time one.

Recognising plants, from build 5 on:

- **+ > Recognise by photo** asks: take a photo or choose one. The suggestions come within 2 seconds.
- Try each of your plants. Tell me which ones are not among the suggestions, and what Flora said instead.
- With the iPhone in Airplane Mode it works the same.
- **Library > Recognise by photo** names a plant without adding it.

Checks and the reminder:

- **Remind me** makes the iPhone ask once. After "Don't Allow", Flora says where to switch it on.
- Set the time two minutes ahead with a plant to check, lock the iPhone and wait: the reminder
  shows on the locked screen, without a sound. Tapping it opens Today.
- Answer everything before the time: no reminder comes.
- The dates of your own plants feel right. Tell me the ones that do not.

The weather, with a plant in a spot outdoors:

- **Use my location** makes the iPhone ask once. After "Don't Allow", Flora asks for your town instead.
- Typing your town finds it, and the coming days look like those in Apple's Weather app.
- Apple's Weather mark shows in light and dark, and **Data sources** opens Apple's page.
- After a rainy day, the check of a plant that gets the rain moves, and its page says "Rain".
- Switch the warnings on. When a night is too cold for a plant outside, the warning comes at 18:00
  on the locked iPhone. Tell me how cold it really got on your balcony.

The opening:

- The logo and "Flora" are there from the first moment, also while the app zooms open. They stand
  still when the iPhone's own picture makes way for the app, then the plant grows, then the app fades
  in. Nothing may jump or change its thickness. Try it in light and in dark.
- In light, the green may be a touch stronger in the first moment. That comes from iOS and is known.
- The icon looks right in Light, Dark and Tinted (touch and hold the Home Screen > Edit > Customize).

Motion, from build 6 on:

- Close a sheet after typing in it, with the keyboard open. The sheet and the keyboard go down together.
- On Today, answer a check. The next question and the note about your answer fade in together, once.
- Buttons, tabs and filters go in a little when you press them, and spring back.
- Settings > Accessibility > Motion > Reduce Motion: all of it changes at once.

Cards, backup and text size:

- **Share a card** on a plant opens the share sheet with the picture. Send one to yourself.
- In the same sheet, **Save Image** makes the iPhone ask once, then the card is in Photos.
- **Plants > Backup > Save a backup**, then Save to Files. Do this before every new build.
- **Choose a backup** opens Files. Restore the one you just saved: all plants and photos are still there.
- Settings > Accessibility > Display & Text Size > Larger Text: Flora's text grows along when you come back.
- With VoiceOver on, add a plant and answer a check without looking.

The two weeks:

- Use Flora for all your plants, and answer the checks as you find the soil. **Checks at the right
  time** on Today counts them. By the second week it should say **Well timed**.

The light meter:

- The comparison is on the Light tab, under **Compare with a lux meter**. Please do it first: it
  makes every later reading better.
- The camera question appears once. After "Don't Allow", Flora says where to switch it on.
- The screen is fully black while it measures, and the phone buzzes at the end.
- In a very dark spot, "Off target by" is below zero. If it is above zero, the formula has that
  sign the wrong way round.
- Share the log opens the iPhone's share sheet.
- The readings are still there after you close the app and restart the phone.
