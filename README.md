# ArkiPasa: Architect Board Exam Reviewer

A free practice app for the Philippine **Architect Licensure Examination (ALE)**. It follows the three board subjects:

- **HTPP**: History & Theory of Architecture, Principles of Planning & Architectural Practice (30%)
- **UBMT**: Utilities, Structural Conceptualization, Building Materials & Technology (30%)
- **ADSP**: Architectural Design and Site Planning (40%; multiple-choice drills on PD 1096 Rules VII–VIII, BP 344, egress and site planning)

Live app: https://markybadz.github.io/arkipasa/ · Install (Android APK, iPhone): https://markybadz.github.io/arkipasa/install/

## Features

- **Practice mode**: answer an item, check it, and read the worked solution right away.
- **Mock exam mode**: timed session (minutes per item is adjustable), answers and solutions shown at the end, scored against the 70% passing mark.
- **Retry missed items**: run a session with only the questions you got wrong last time.
- **Daily lesson**: one topic note (with a diagram where it helps) and a 5-item exercise each day, the same for everyone on that date, with a daily streak.
- **Board exam by subject**: separate timed mocks for Subject A, B and C (25, 50 or 100 items at 3 minutes each), spread over every topic area, plus a board standing that applies the 30/30/40 weights and the RA 9266 rule (70% average, no subject below 50%).
- **RPG levels and badges**: XP from every correct answer, daily lesson, weekly challenge, board mock and side quest; 50 levels with ranks from Reviewee to Topnotcher, a level per subject (Lore, Craft, Design) and 17 badges.
- **Side quest: 90-day campaign**: one quest a day for three months (Foundation, Strengthen, Simulation), with a timed boss fight every 7th day and full A, B and C mocks on days 88–90.
- **Weekly challenge and streaks**: a fixed weekly set per subject and difficulty.
- **About 10,000 questions**: about 740 concept and worked items, plus about 9,300 computed drills (fees, density, Rule VII, BP 344, egress, structures, estimating, utilities, lighting, acoustics, site), each with its own numbers and a worked solution.
- **Notes**: 26 topic cards with line diagrams (Greek orders, beam moments, Rule VII lot parts, ramps, stairs, traps and more).
- **Progress page**: coverage and accuracy per subject, weakest topics, and recent session scores. Progress is saved in the browser (localStorage).

## All-free mode (current)

The app is free for everyone right now: GitHub Pages serves the repo itself (https://markybadz.github.io/arkipasa/), where `config.js` has `FULL_BUILD = true`, so every question, mock exams and Hard mode are open and there is no Unlock button. The Android APK carries everything too and is published to GitHub Releases. The Donate screen stays.

To start selling later: set the repo variable `PAID_MODE` to `true`, then follow "Free and full versions" and "Deploying" below (Cloudflare secrets, then make the repo private). All the paid-mode code stays in the repo.

## Free and full versions

The public site and the Android APK carry only the **free set** (about 100 fixed questions plus 12 easy random-number sets, see `FREE_FIXED` and `FREE_TEMPLATES` in `tools/build.mjs`). Everything else (the full bank, mock exams, Hard mode and Hard weekly challenges) unlocks with a code:

- **Own codes** (`AP-XXXX-XXXX-XXXX-XXXX`) for GCash / Maya sales. Make them on the seller page, `<site>/admin/`.
- **Gumroad license keys** work as codes once `GUMROAD_PRODUCT_ID` is set.

How it is protected: `tools/build.mjs` writes the free site to `dist/` and the paid questions into `build/pro-bundle.mjs`, which only the Cloudflare Pages Function `functions/api/pro.js` imports. A phone gets it after `/api/unlock` accepts its code and keeps it for offline use. Each code works on `MAX_DEVICES` phones (default 3); the seller page can check, move (clear phones) or turn off a code. The repo itself must stay **private**, because it holds every question.

Server settings (set by the deploy workflow, see below): secrets `CODE_SECRET`, `ADMIN_PASSWORD`, optional `GUMROAD_PRODUCT_ID`, `MAX_DEVICES`; KV binding `UNLOCKS`. The server code is in `server/lib.js` and `functions/api/`.

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`: build the free site and paid bundle, test the unlock server, build the Android APK from the free site, and publish all of it to Cloudflare Pages (APK at `<site>/install/ArkiPasa.apk`).

GitHub repo settings it needs: secrets `CLOUDFLARE_API_TOKEN` (permissions: Account > Cloudflare Pages > Edit and Account > Workers KV Storage > Edit), `CLOUDFLARE_ACCOUNT_ID`, `ADMIN_PASSWORD`, `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`. Optional variables: `BUY_GUMROAD_URL`, `BUY_FACEBOOK_URL`, `PRICE_TEXT`, `GUMROAD_PRODUCT_ID`, `MAX_DEVICES`, `SITE_URL` (only for a custom domain), `CF_PAGES_PROJECT`.

Nothing has to be set up in the Cloudflare dashboard: `tools/cloudflare-setup.mjs` (run by the workflow) creates the Pages project, the KV namespace bound as `UNLOCKS`, and the server secrets (`CODE_SECRET` is made once at random and never changed; `ADMIN_PASSWORD` and `GUMROAD_PRODUCT_ID` are copied from GitHub on every deploy). The run summary shows the site address.

To ship an update, bump `version.js` and push to `main`. Open websites show "A new version is ready", and the Android app compares its version with the site's `version.js` and offers the new APK. Unlocked phones fetch new paid questions once a day.

iPhone/iPad: the install page (`install/#ios`) walks users through Safari's Add to Home Screen, with steps for iOS 26 (••• → Share) and iOS 18 or older (Share button), and tells people who opened the link inside Facebook/Messenger/Instagram/TikTok to open it in Safari first. The installed web app runs full screen and offline. `install/ArkiPasa-iOS.mobileconfig` is kept as a fallback (GitHub Pages serves it without Apple's profile content type, so it is not the main path). A real App Store app would need the Apple Developer Program ($99/year) and a Mac or cloud macOS build of the Capacitor iOS project.

## Google Play

Every push to main also builds **ArkiPasa.aab**, an Android App Bundle for Google Play, signed with the same key as the APK (alias `arkipasa`, repo secrets `ANDROID_KEYSTORE_B64` / `ANDROID_KEYSTORE_PASSWORD`). Play uses that key as the upload key. Download it from the workflow run's artifacts (Actions > Build and deploy > the latest run > `ArkiPasa-play-aab-…`).

- **versionCode** is the workflow run number, so every build is higher than the last. versionName comes from `version.js`.
- **targetSdk** comes from the Capacitor template (37 with Capacitor 9). The build fails if it is below 36, Google Play's minimum since 31 Aug 2026.
- The .aab is built with `STORE_BUILD = true` in config.js: no APK update check (Play updates the app) and no Donate screen (Play requires Play billing for in-app tips). The APK and the website are unchanged.
- Submit the all-free build only: in paid mode the unlock screen links Gumroad and GCash, which Play does not allow.
- Privacy policy: `privacy/index.html`, live at https://markybadz.github.io/arkipasa/privacy/
- Pull requests run the same build (APK and .aab) to check it, and publish nothing.

## Content rules

Only original problems and generated ones. Nothing is copied or paraphrased from commercial reviewers. Problem types seen in past boards may be used with new wording and numbers, and every computed answer is worked out by script (the Python generators are kept outside the repo, in the project files `question-generators/`). Reference PDFs are never committed; users can keep their own on the My PDFs tab, stored only on their phone.

## Run it

Open `index.html` in a browser, or serve the folder (`python3 -m http.server 8000`). Run straight from the repo, the app has every question unlocked (`config.js` sets `FULL_BUILD`).

To try the real free/paid split with the unlock server:

```sh
node tools/build.mjs && node tools/serve.mjs   # http://localhost:8788, seller page /admin/ (password: admin)
node tools/test-server.mjs "$PWD"              # unlock server tests
```

## Add questions

Questions live in `data/questions.js` and `data/questions-web.js`; random-number templates in `data/generators.js`. New questions are paid content unless `tools/build.mjs` marks them free. Each entry looks like this:

```js
{
  id: "c-ramp-9", subject: "ADSP", topic: "Accessibility – Ramps",
  q: "Question stem…",
  choices: ["A", "B", "C", "D"],
  answer: 0,            // index of the correct choice
  solution: "Worked solution shown after answering",
}
```

`subject` must be one of `HTPP`, `UBMT` or `ADSP`. Ids are permanent: progress is saved by id. Choices are shuffled each time an item is shown.
