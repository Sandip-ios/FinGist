# FinGist: Google Play listing and release steps

Everything to enter in Google Play Console (https://play.google.com/console). Texts fit Google's limits.
Graphics are in `app/store-assets/play/` (made by `node app/store-assets/play.js`).

---

## 0. Before you start (one time)

### a) Alerts on Android: Firebase (free, about 10 minutes)
Android alerts go through Google's Firebase Cloud Messaging, so Expo needs a Firebase key.
1. https://console.firebase.google.com → **Add project** → name `FinGist` → Google Analytics **off** → Create.
2. On the project page click the **Android** icon → package name `com.sandippatel.fingist` → nickname `FinGist`
   → **Register app** → **Download google-services.json** → skip the remaining steps.
3. Put the file here: `~/fingist/app/google-services.json` (the app picks it up automatically via `app.config.js`).
4. Firebase → ⚙ **Project settings → Service accounts → Generate new private key** → a `.json` file downloads.
   Keep it private (never on GitHub).
5. Give that key to Expo:
   ```
   cd ~/fingist/app && npx eas-cli@latest credentials -p android
   ```
   → **production** → **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)**
   → **Upload a new service account key** → path to the private key `.json` from step 4.

### b) Build the Android app (.aab) with EAS (Expo's free cloud build)
```
cd ~/fingist/app && git add google-services.json && npx eas-cli@latest build -p android --profile production
```
- First time it asks **"Generate a new Android Keystore?"** → **Yes** (Expo keeps it safe; Play uses it to trust your updates).
- The build runs in the cloud (free plan: usually 10–30 minutes in the queue). At the end you get a link to download the **.aab** file.
- `google-services.json` must be committed, because the cloud build only receives files that git tracks. It is not a secret
  (Google says so); the service-account key from step a-4 **is** secret and is never committed.

### c) Play Console account
- If your personal developer account was created after **13 November 2023**, Google requires a **closed test with at least
  12 testers for 14 days in a row** before you can publish to everyone. Plan for this (friends and family with Android phones
  join through a link). The Console shows this under **Dashboard → Publish your app**.

---

## 1. Create the app
Play Console → **Create app**

| Field | Value |
|---|---|
| App name | **FinGist: Stock Market News** |
| Default language | English (India) – en-IN |
| App or game | App |
| Free or paid | Free |
| Declarations | Tick Developer Program Policies and US export laws |

## 2. Store settings (Grow → Store presence → Store settings)

| Field | Value |
|---|---|
| App category | **News & Magazines** |
| Tags | Business news, Finance news, Stock market (pick the closest ones offered, up to 5) |
| Email | sandypatel8889@gmail.com |
| Website | https://fingist-api.fingist-sandip.workers.dev/ (change when your site is live) |
| Phone | optional (leave empty) |
| External marketing | your choice (leave on) |

> Why News & Magazines and not Finance: Google treats Finance-category apps as financial services and asks for extra
> declarations and licences. FinGist is news only.

## 3. Main store listing (Grow → Store presence → Main store listing)

### App name (max 30)
```
FinGist: Stock Market News
```

### Short description (max 80)
```
Stock market & business news in 60 words, with alerts for stocks you follow.
```

### Full description (max 4000)
```
FinGist is a stock market news app that turns the day's share market, business and finance news into short, simple cards. Read the publisher's headline and a 30 to 50 word summary in plain English, then open the full article if you want more.

STOCK MARKET NEWS IN SHORT
• One story per card: swipe up for the next story, swipe left or right to change topic.
• Topics: Top stories, Markets, Stocks, Earnings, IPO, Economy, Policy, Banking, Commodities, Corporate actions and Global markets.
• Indian stock market news, global markets news, or both: you choose.
• Each card shows the category, the companies involved, whether the news is positive or negative, and how important it is.
• One card per story: when several publishers report the same news, their headlines and the latest updates are listed together.

FOLLOW STOCKS AND COMPANIES
• Follow the listed companies you care about.
• Their news collects in your own Following tab.
• Get a stock alert when there is news about a company you follow.

MARKET ALERTS ON YOUR TERMS
• Morning market mood before the Indian share market opens.
• Market open updates for India and the US.
• Evening wrap after the Indian market closes.
• Alerts for major business news, such as interest rate decisions and big market moves.
• Alerts are spaced out, stay quiet at night in your own time zone, and every type can be turned off.

SEARCH AND TRENDING NEWS
• Search any company, stock symbol or topic, with suggestions as you type.
• See trending topics and the companies in the news today.
• Results, IPO news and economy news are one search away.

READ YOUR WAY
• Continue where you left off after a break.
• Stories you have already read are marked.
• Bookmark stories to read later and share any story as a clean image card.
• Light, Night or Auto theme, and news you have loaded stays available offline.
• No account, no sign-up and no ads.

FOR INVESTORS IN INDIA AND ABROAD
Whether you trade every day, invest for the long term or follow the Indian stock market from another country, FinGist keeps you up to date with business news in a few minutes a day.

CREDIT TO PUBLISHERS
News comes from the public news feeds of business publishers, central banks and market regulators. Every card names its publisher and links to the original article. Summaries are created automatically from the publisher's headline and description and may miss details, so please read the full story before relying on it.

NOT INVESTMENT ADVICE
FinGist is a news app. Nothing in it is investment advice or a recommendation to buy or sell any security. FinGist is not registered with SEBI as an investment adviser or research analyst.

Questions or feedback: sandypatel8889@gmail.com
```

### Graphics
| Field | File | Size |
|---|---|---|
| App icon | `play/icon-512.png` | 512 × 512 PNG |
| Feature graphic | `play/feature-1024x500.png` | 1024 × 500 PNG |
| Phone screenshots (2–8) | `play/phone-1.png` … `phone-5.png` | 1080 × 2160 PNG (Android frame; remake with `node app/store-assets/play.js`) |
| Video | leave empty | |
| Tablet screenshots | leave empty (optional) | |

Screenshot order: 1 Market news in 60 words · 2 Follow the stocks you care about · 3 Dalal Street to Wall Street ·
4 Find any company fast · 5 Alerts that matter.

## 4. App content (Policy → App content) — answer every item

| Item | Answer |
|---|---|
| **Privacy policy** | `https://fingist-api.fingist-sandip.workers.dev/privacy` |
| **App access** | All functionality is available without special access (no login) |
| **Ads** | **No**, my app does not contain ads |
| **Content rating** | Start questionnaire → email → category **Reference, News, or Educational** → answer **No** to every content question (violence, sexuality, language, drugs, gambling, user interaction, sharing location, purchases). Expected result: Everyone / 3+ |
| **Target audience and content** | **18 and over** only (financial news; keeps the app outside the Families policy). "Could your store listing unintentionally appeal to children?" → **No** |
| **News apps** | **Yes**, my app is a news app. FinGist shows each story's publisher and a link to the original; your contact details are in the app (More → Send feedback) and on the website |
| **Data safety** | see section 5 |
| **Government apps** | No |
| **Financial features** | **My app doesn't provide any financial features** (news only: no trading, loans, payments or advice) |
| **Health** | No health features |
| **Advertising ID** | **No**, the app does not use an advertising ID |

## 5. Data safety (Policy → App content → Data safety)

**Data collection and security**
| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS only) |
| Which account creation methods does your app support? | **My app does not allow users to create an account** |
| Do you provide a way for users to request that their data is deleted? | **Yes**: turning alerts off deletes the phone's alert data, and users can email sandypatel8889@gmail.com |

**Data types** (tick only these two)
| Data type | Collected | Shared | Processed ephemerally | Required or optional | Purpose |
|---|---|---|---|---|---|
| **Device or other IDs** (the alert token) | Yes | **No** | No | **Optional** (only when alerts are on) | App functionality |
| **App activity → Other actions** (alert settings and followed companies) | Yes | **No** | No | **Optional** | App functionality |

"Shared" means given to another company for its own use. Expo, Google and Cloudflare only deliver alerts or host the
server for FinGist, so they count as service providers, not sharing.

## 6. Countries (Release → Production → Countries / regions)
**India** only for the first release (alert times follow India time). Add other countries later.

## 7. Release

### Closed test (required first for new personal accounts)
1. **Test and release → Testing → Closed testing → Create track** → name `Friends`.
2. **Testers**: create an email list with at least 12 Gmail addresses of people with Android phones.
3. **Create new release** → upload the **.aab** from EAS → release name `1.0.0 (1)` → release notes:
   ```
   First release of FinGist: stock market news in 60 words, company alerts and market updates.
   ```
4. **Review release → Start rollout to Closed testing**. Share the opt-in link with testers; they install from Play.
5. Keep at least 12 testers opted in for **14 days**, then **Dashboard → Apply for production**.

### Production
1. **Production → Create new release** → **Add from library** (the same .aab) → same release notes.
2. **Review release → Start rollout to Production**. Google's review usually takes a few hours to a few days.

## 8. After approval
- Share the Play Store link: `https://play.google.com/store/apps/details?id=com.sandippatel.fingist`
- The app's **Rate** button already opens this page on Android.

## 9. Policy check (why this should pass review)

| Google Play policy | How FinGist follows it |
|---|---|
| Metadata | No "best", "#1", rankings, prices, emojis in the title, or repeated keywords; no other brands in title or short description |
| Store listing images | Real app screens, no phone frame or other platform's status bar, no misleading claims |
| News policy | Declared as a news app; every story names its publisher and links to the original; contact info available |
| Financial features | Declared "none": no trading, credit, payments or investment advice; clear disclaimer |
| User data | Data safety answers match the privacy policy; HTTPS; no accounts, no ads, no tracking |
| Notifications | Asks permission (Android 13+); news alerts only; every type can be turned off |
| Intellectual property | Headlines with credit and links; no full articles; licensed photos with credit |
