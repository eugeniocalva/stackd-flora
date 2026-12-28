# Recognise a plant by photo: plan

Status 2026-12-25: all four steps are done and on the main branch, after every check on GitHub passed. It went to
TestFlight the same day, as 0.1.0 (5). Not tried on a real iPhone yet.

Take or choose a photo, and Flora suggests up to three plants. You tap the right one. It works
without internet, and the photo never leaves the iPhone.

## 1. What the owner decided

| Question | Decision |
|---|---|
| Where the photo is looked at | On the phone only. No server, no account, no cost per photo |
| Where you find it | In **Add a plant**, and in the **Library** as a look-up without adding |
| How a plant is chosen | You always choose. Flora never fills in a name by itself |
| The 19 guide plants the model does not know | Teach them, and leave out those that stay unreliable |
| The model's licence | Accepted, with credit in the app. Get legal advice before a paid launch |
| Test with the owner's own plants | On TestFlight, once a build is out |

This replaces decision D5, "No photo AI", in the [main plan](flora-poc-plan.md).

## 2. How it will work

**Add a plant**

1. Above the search there is a button, **Recognise by photo**. The iPhone asks: take a photo or choose one.
2. Flora shows your photo and up to three plants, each with its picture, everyday name and scientific name.
   Above them it says "Most likely", or "Not sure. Perhaps one of these".
3. You tap one, and the form opens with its kind filled in and your photo as the plant's first photo.
4. If none fits: **Add another photo** (up to three, looked at together) or **None of these**, which goes
   to the search. Your photo is kept for the form.

**Library**

1. The same button, beside the search: "What plant is this?"
2. Tapping a suggestion opens its page: light, care and pets. From there you can add it, or put it on the wishlist.
3. The photo is thrown away unless you add the plant.

**Said honestly in the app**

- Compare the pictures before you choose. Pet advice is only right if the plant is.
- Varieties are not told apart: a variegated monstera is a monstera.
- Flora can suggest a plant it has no care for, such as a gardenia. Then it says so before you add it, and that it does not
  know whether the plant is safe for pets.
- Flora cannot tell that something is not a plant. A photo of a cat also gets suggestions, usually as "Not sure".

## 3. What was measured (2026-12-25, on this PC)

The model is [Iris 9](https://huggingface.co/brunopaiva15/iris), 9 MB, 1,569 species, CC BY 4.0. It leads to 132 of the
150 guides by itself. Flora taught it 11 more, from 267 free photos.

`node tools/teach.mjs <folder> --check` repeats these numbers, with the app's own code. Each photographer's photos are
tested by what the photos of the others taught.

| Photos | Right plant first | Among three |
|---|---|---|
| 423 of plants the model knew | 78% | 89% |
| 267 of plants Flora taught it | 85% | 91% |
| **All 690** | **81%** | **90%** |

- **"Most likely"** is said from a share of 0.8. That is in 70% of the photos, and then it is right in 94%.
- **A second photo helps a lot:** in 55 plants with two photos, the right one came first in 89% instead of 82%, and was
  among three in all 55 instead of 93%. The shares of the photos are averaged.
- **The strictest test** was taught and tuned on the first 490 photos only, and tested on 200 newer ones by other people: 76%
  first, 88% among three, and "Most likely" right in 89%. The plants the model knew reached 93% among three, the taught ones
  only 79%. The files in the app are taught from 267 photos instead of 190, so expect something between 79% and 91%.
- **Teaching costs the known plants little:** they come first in 78% instead of 79%, and stay among three in 9 of 10.
- **Speed:** a photo takes about 0.07 seconds on this PC and 0.12 to 0.28 on GitHub's simulated iPhone. Not timed on a real one.

**The taught plants:** African mask plant, rex begonia, round-leaf calathea, purple passion plant, amaryllis, pitcher
plant, slipper orchid, watermelon peperomia, moth orchid, false aralia, mini monstera. The round-leaf calathea has only 5
examples and the mini monstera 8, so those two are the least certain. Cebu blue pothos needed no teaching: the model knew it.

**Not recognised (7), add these by name:**

- Velvet cardboard anthurium, whale fin snake plant, string of turtles, Philodendron Xanadu: tried, but too few free photos,
  and under the limit of 75%.
- Philodendron Birkin, raindrop peperomia, pinstripe plant: no usable free photos, or one.

**Limits of these numbers**

- Some names on iNaturalist are wrong, so the true result may be better.
- All photos are from iNaturalist and Wikimedia Commons, many taken outdoors. At home it may do better or worse.
- A houseplant that Flora does not know still gets "Most likely" in almost half of the photos (12 of 26).

## 4. How it is built

- **The engine** is Google's LiteRT (`@litertjs/core`, Apache 2.0), running inside the app's own page. The same code runs
  in the browser on this PC, in GitHub's tests and on the iPhone, without new Swift code.
- **Security rule:** the page may additionally run WebAssembly (`'wasm-unsafe-eval'`). It still may not load or contact
  anything outside the app.
- **Files in the app:** the model, the list of its names, and one row of numbers per taught plant. No example photo
  is shipped. The app reads the model's last layer from the same file, so nothing is in there twice.
- **Size:** about 11 MB more to download, so roughly 22 MB instead of 11.
- **When it loads:** only when you tap the button, and it is let go afterwards.
- **Changed model:** its input is fixed to one photo, and it hands over what it sees instead of names. The licence asks us to say so, and
  **Photos and sources** in the app does.
- **Two scripts**, so the files can be made again: `tools/recognise.py` prepares the model, `tools/teach.mjs` teaches it the
  plants in `tools/examples.json`, which also credits every photographer.
- **New code:** `src/library/recognise.ts` (from scores to suggestions), `src/engine/shrink.ts` (makes the photo smaller the same way on
  every phone), `src/native/recognise.ts`
  (the engine), `src/store/recognise.ts` (starts it, one photo at a time, and lets it go), `src/screens/Recognise.tsx` (the
  screen both places use). Changed: `PlantSheet`, `Library`, `Credits`,
  the texts, and the camera sentence iOS shows.
- **Privacy:** no change to what leaves the phone, so the App Store privacy answers stay the same.

## 5. Steps

| Step | What happens | Done when |
|---|---|---|
| **1 Prove it on the iPhone's engine** (done) | Engine and model in the app behind a test only. GitHub runs it in WebKit and on the simulated iPhone | The same photo gives the same plant as on this PC, in under 2 seconds |
| **2 Teach and tune** (done) | More examples, the guides from P to Z, the limits for "Most likely" and "Not sure" | Section 6 |
| **3 The screens** (done) | Both places, second photo, nothing recognised, large text, light and dark, VoiceOver names | Whole flows pass in all three test setups |
| **4 Review and hand over** (done, section 9) | Security review, credits, notes, every test, pictures of each screen looked at | You try it at localhost:5190, then decide about publishing and a TestFlight build |

Step 1 comes first because it is the one thing this PC cannot show. It needs a branch on GitHub, so it needs a yes to
publish that branch. If the engine does not run in WebKit, the fallback is to convert the model to Apple's Core ML and call
it from Flora's Swift plugin. That is more work, and I would come back to you before starting it.

## 6. When it is good enough

- Plants with a guide, known or taught: the right one among three in at least 85% of photos not used for teaching.
- "Most likely" is right at least 9 times in 10 for plants Flora knows.
- A taught plant stays only if it is among three in at least 75% of its test photos.
- On your iPhone: suggestions within 2 seconds, and at least 8 in 10 of your own plants among three.

## 7. Risks

| Risk | What we do |
|---|---|
| The engine fails or is slow in WebKit | Step 1 finds out first. Fallback: Core ML |
| A confident wrong answer. Plants the model never learned get "Most likely" in almost half of the photos | You always choose, with pictures. "None of these" is always there |
| Wrong pet advice after a wrong choice | The reminder to compare, on every result |
| Lockdown Mode may switch WebAssembly off | Flora says it cannot recognise here and offers the search |
| The licence: the list of photographers is lost, and share-alike photos were used | Credit, one replaceable model file, legal advice before a paid launch |
| The model's maker stops | The files are in the app and in our repository |

## 8. Not included

Diagnosing sick plants from a photo, varieties, recognising plants you already have, an online service such as Pl@ntNet,
and learning from your corrections. Each can follow later.

## 9. Security review (2026-12-25)

Done by Claude, who also wrote the code. Nobody else has looked at it. No way in was found.

| What | Result |
|---|---|
| Does a photo leave the phone? | No. In the finished build a look-up only asks for files of the app itself |
| Does a look-up leave something behind? | No. What the app keeps is the same before and after, until you save the plant |
| Where the photo was taken | Dropped before Flora looks at it, as with every photo in the app |
| May the page now run foreign code? | No. WebAssembly is allowed, scripts from a text or from outside are not. Nothing was refused in the test |
| Is the model the one we checked? | Yes. Made again from the original, whose fingerprint is in `tools/recognise.py`, it is the same to the byte |
| The new package | LiteRT 2.6.0 by Google: signature valid, runs nothing when installed, no known flaws in what ships |
| Names from the model | Shown as text only, never as code or as the name of a file |

Found and fixed: the app named the software in it, but did not carry the texts of the licences, as MIT, ISC, Apache 2.0 and the
font licence ask. The build now collects them from the packages, and stops when one is missing. They are in the app under
**Photos and sources**.

Still open: LiteRT itself contains other open software, and its package does not list it. Part of the legal advice before a
paid launch.
