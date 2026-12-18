# FinGist: next release checklist

## Version 1.3 (iOS build 4, Android) — ready to build
Store "What's new" text (App Store and Play, under 500 characters):

> • Made for tablets: a clean reading layout in portrait and landscape
> • Stories fit properly with larger text sizes
> • Smoother pull to refresh
> • "Continue where you left off" hides once you start reading new stories
> • Photos load reliably in every category
> • Bug fixes and improvements

After 1.3 is live in both stores: set `APP_IOS_LATEST` and `APP_ANDROID_LATEST` to "1.3.0" in
`backend/wrangler.toml` and run `npm run deploy` (the in-app update card then tells 1.2 users).

Changes in 1.3:
- [ ] **Continue pill fix**: ✕ now hides "Continue where you left off" in every tab and it stays hidden (it came back
      when you left a tab and returned). It is offered only for the spot from before this visit, after a break.
      Swiping to the next story, or tapping "N new stories" / the tab / the logo, also hides it in that tab
      (you chose to read the new stories).
- [ ] **New-story count**: the feed is now in publisher-time order (server change, live after deploy). A story that
      arrives late can land above the card you are on; the "N new stories" pill now counts it too.
- [ ] **Tablets (Android)**: the app is a centred reading column on tablets (no stretched cards), with a
      taller photo and larger text in portrait, and up to 6 "More on this story" headlines before "Show more". Tablets can rotate to landscape (wider card, photo beside the
      story); phones stay in portrait.
- [ ] **Large text setting**: the phone's text size setting still enlarges text, but at most 1.2x, so cards keep
      their summary (it was cut off on iPhones with very large text) and labels like "Theme" don't break.
- [ ] **Smoother pull to refresh**: the first card no longer shrinks/fades while pulling, and there is no extra
      scroll jump when the spinner closes.
- [ ] **Android photos in other tabs**: a photo that loaded while its tab was off screen is drawn again when
      shown (it could stay blank). A tab loaded in the background no longer marks its first story "Read".
- [ ] New native module (expo-screen-orientation): needs a fresh EAS build (not an over-the-air update).
- [x] Version `"1.3.0"`, iOS `"buildNumber": "4"` in `app/app.json`; `WHATS_NEW['1.3.0']` added.

## Version 1.2 (iOS build 3 and Android submitted for review, Dec 2026)
- [ ] **Back to latest in one tap**: tap the tab you are on (e.g. Top stories) or the FinGist logo to jump to the
      newest story and check for new news, instead of swiping all the way up.
- [ ] **Update card**: when a newer version is in the store, a small card at the bottom says so ("Update" opens the
      store page; ✕ hides it until the next version). In an emergency the server can also require an update.
- [ ] **What's new sheet**: shown once after updating (not on a fresh install). Text in `app/src/lib/whatsNew.ts`,
      one entry per version.
- [x] Version: `"version": "1.2.0"` in `app/app.json` (iOS build number 3; raise it for every new upload).
- [ ] **After each store release is live**: set `APP_IOS_LATEST` / `APP_ANDROID_LATEST` in `backend/wrangler.toml`
      to the new version and run `npm run deploy`. Never raise it before the version is live in that store, or the
      card points people to an update they can't get yet. `*_MINIMUM` is for emergencies only.
- [ ] Optional: alert times in Settings → Notifications shown in the phone's local time for people outside India.

### 1.2 "What's New" text (both stores)
```
• Back to the latest news in one tap: tap the tab you are on, or the FinGist logo
• A small reminder when a new version of FinGist is available
• Quieter nights abroad: alerts now follow your own time zone
• Small fixes and improvements
```

### 1.2 notes for the reviewer
```
FinGist is a market news reader. No login needed.

New in 1.2: tapping the current tab or the FinGist logo jumps back to the newest story. A small card appears only when a newer version is in the App Store and can be closed. Alerts are news only and can be turned off in More → Notifications. News only, not investment advice.
```

## Server-only, after 1.1 is live (no app release needed)
- [x] Quiet hours in each phone's local time zone (1.1 sends the time zone; server change Dec 2026, live after `npm run deploy`).

# Version 1.1 (uploaded as iOS build 2, Dec 2026)

Version 1.0 is live on the stores. This file collects everything waiting for the next app release.
Server changes (news, alerts, sources) go live with `npm run deploy` and do **not** need an app release.

## Already in the code, waiting for 1.1
- [ ] **Android icon fix**: full "FinGist" logo inside the launcher's safe area (1.0 shows "FinGis").
- [ ] **Credit to publishers** list in More → About includes the new sources
      (Times of India, Hindustan Times, Indian Express, BBC, Bank of England).

- [ ] **Story grouping (like Pulse)**: one card per news story, with "More on this story" listing other publishers'
      headlines and later updates under the summary (up to 3; "Show more" opens the rest inside the card; small phones
      get a "+N more updates" bar). "UPDATED" tag when a new development took over the card, "NEW" on headlines added
      since you last saw it. Search shows "Trending now" topics.
      Server part is live once deployed (1.0 users already get one card per story, without the list).

- [ ] **Continue where you left off**: after a break the feed still opens on the newest story, with a green
      "Continue where you left off" pill that jumps to the card you were reading (per tab and region, kept for
      18 hours; shown only when 2+ newer stories are above it; loads older pages if needed; ✕ to dismiss).

- [ ] **Read status**: a story counts as read after 3 seconds on its card or when its article is opened (also
      headlines under "More on this story" and saved stories). Read cards show "✓ Read" on the photo; read items in
      the related list, Search and Saved are greyed with "✓ Read". Kept on the phone for 7 days. The tag shows when
      you come back to a card you read (not while you are still reading it).

- [ ] **App tour, 7 steps**: topics, India/Global, the card (now mentions "More on this story"), Read/save/share
      buttons, Following, Search & saved, menu. People who already did the tour see a one-time tip on their first
      grouped card instead ("New: other publishers' headlines…", Got it).

- [ ] **Rating request**: Apple's/Google's own rating popup, only for people who used the app on 5+ different days
      and read 15+ stories, right after finishing a story; at most 3 times, 4+ months apart (the stores limit it too).
      Uses expo-store-review, already in the app (no new native module).

- [ ] **Time zone sent with alert settings** (e.g. "Asia/Dubai"; the server ignores it for now). Lets the server later
      keep quiet hours and alert times in local time for people outside India, without another app release.

- [ ] **Reliability fixes from the full test (Dec 2026)**:
      - network requests give up after 15 s, so a bad connection shows "Couldn't load news" + Try again instead of loading forever
      - a card photo that fails to load shows the category design (cards and search thumbnails) instead of an empty box
      - corrupted saved data (alerts, bookmarks, follows, recent searches) can no longer stop the app or the first-launch steps
      - paging uses the server's new "time_id" position, so no story is skipped while scrolling

## To do before building 1.1
- [x] **Version numbers** in `app/app.json` (done: 1.1.0, iOS build 2):
      - `"version": "1.1.0"`
      - iOS build number: add `"buildNumber": "2"` under `ios` (Xcode builds don't count up by themselves; each upload needs a higher number)
      - Android: EAS counts the versionCode up automatically (it was 3 for 1.0)
- [x] **Store IDs** (done: 6839642335): put the App Store ID in `app/app.json` → `extra.iosAppStoreId`, so **Rate** and **Share** open the
      real App Store page (find it in App Store Connect → App Information → Apple ID).
- [ ] **Website**: if your own domain is live, update `websiteUrl`, `privacyUrl`, `termsUrl` in `app/app.json`,
      and the Privacy / Support URLs in App Store Connect and Play Console.
- [ ] **Android R8 code shrinking** (Play Console suggestion): smaller, faster app. Needs `expo-build-properties`
      with `enableMinifyInReleaseBuilds` / `enableShrinkResourcesInReleaseBuilds`, then careful testing.
- [ ] **Edge-to-edge warning** (Play Console suggestion): update Expo SDK / React Native to the latest patch versions.
- [ ] Optional: **publisher name** ("FinGist is published by …") on Contact, Privacy and Terms pages.
- [ ] Optional: **local time zones for alerts** before opening the app to more countries (NRI markets).

- [ ] **App Store keywords** (App Store Connect → the 1.1 version → Keywords), see STORE_LISTING.md:
      `short,summary,quick,finance,economy,ipo,earnings,invest,equity,money,alerts,headlines,india,global`
      Play Store has no keywords field: its short description and full description already use these words.

## Build and upload
iOS (Xcode):
```
cd ~/fingist && git pull && cd app && npm install && npx expo prebuild --clean -p ios && open ios/FinGist.xcworkspace
```
Signing & Capabilities → Team, Push Notifications listed → Any iOS Device → Product → Archive → Distribute → App Store Connect.
App Store Connect → **+ Version 1.1** → "What's New" text → select the build → Submit.

Android (EAS):
```
cd ~/fingist/app && npx eas-cli@latest build -p android --profile production
```
Play Console → Production → **Create new release** → upload the .aab → release notes → Send for review.

### "What's New" text (both stores)
```
• One card per story: see every publisher's headline and the latest updates under the summary
• Trending now: tap a hot topic to see all its news
• Continue where you left off after a break, and see which stories you've already read
• Sharper app icon on Android
• More news sources: Times of India, Hindustan Times, Indian Express, BBC and Bank of England
• Smarter alerts: no repeats of the same news, market open and close updates with index moves
• Small fixes and improvements
```
(Most alert improvements come from the server and already work for 1.0 users; listing them here is still accurate
for what users get with this version.)

## After release
- [ ] Install from both stores and check: news loads, swipe, search, follow, alerts arrive.
- [ ] Watch Play Console → Android vitals and App Store Connect → Crashes for the first days.
