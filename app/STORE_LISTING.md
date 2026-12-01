# FinGist: App Store listing

Copy each field into App Store Connect (https://appstoreconnect.apple.com → Apps → + New App).
Character limits are Apple's; every text below fits.

---

## 1. New App form

| Field | Value |
|---|---|
| Platform | iOS |
| Name (max 30) | **FinGist: Market News** |
| Primary language | English (India) — or English (U.S.) if you want one listing worldwide |
| Bundle ID | com.sandippatel.fingist |
| SKU | fingist-ios-001 |
| User access | Full access |

## 2. App Information

| Field | Value |
|---|---|
| Subtitle (max 30) | **Stock market news in 60 words** |
| Primary category | **News** |
| Secondary category | **Finance** |
| Content rights | "Does your app contain, show, or access third-party content?" → **Yes**, and confirm you have the rights to use it. FinGist shows only headlines, short summaries, publisher names and links to the original articles (from publishers' public RSS feeds), and licensed photos from Unsplash/Pexels. |
| Age rating | Answer **None / No** to every question → **4+** |

> Why News first: FinGist gives news, not financial services. Listing it as Finance first can
> lead Apple to ask for a company (organization) developer account.

## 3. Pricing and Availability

- Price: **Free (₹0)**
- Availability: **All countries**, or India only for the first release if you prefer a smaller start.

## 4. App Privacy (the "nutrition label")

Privacy Policy URL: `https://fingist-api.fingist-sandip.workers.dev/privacy` (replace with your website when it is live)

"Do you or your third-party partners collect data from this app?" → **Yes**

| Data type | Collected? | Linked to the user? | Used for tracking? | Purpose |
|---|---|---|---|---|
| Identifiers → **Device ID** (the push token for alerts) | Yes | **No** | **No** | App Functionality |
| Other Data → **Other Data Types** (alert settings and followed companies) | Yes | **No** | **No** | App Functionality |

Everything else (name, email, location, contacts, browsing, purchases, usage data, diagnostics, search history): **not collected**.
Search words are sent to the server only to find matching news and are not stored, so they don't count as collected data.

## 5. Version 1.0 page

### Promotional text (max 170, can be changed any time without review)
```
New: follow companies like Axis Bank or Tata Motors and get an alert the moment there is news about them. Plus a 3:50 pm evening wrap after the market close.
```

### Description (max 4000)
```
Indian and global stock market news, short and clear. FinGist turns the day's market news into simple cards: the publisher's headline, a 30 to 50 word summary in plain English, and a link to the full article.

SWIPE THROUGH THE MARKET
• One story per card. Swipe up for the next one, swipe left or right to change topic.
• Top stories, Markets, Stocks, Earnings, IPO, Economy, Policy & RBI, Banking, Commodities, Corporate actions and Global.
• Choose India (NSE, BSE, RBI, SEBI), Global (Wall Street and world markets) or both.
• Every card shows the category, the companies involved, the tone of the news and how much it matters.

FOLLOW YOUR COMPANIES
• Follow companies like Reliance, HDFC Bank, Infosys, Tata Motors or Paras Defence.
• Their news collects in your own Following tab.
• Get an alert when something happens to them.

ALERTS THAT RESPECT YOUR TIME
• Morning market mood before the market opens.
• Market open update for India and for Wall Street.
• Evening wrap after the Indian market close.
• Major news (rate decisions, big market moves, large company events) within minutes.
• Other important news is spaced out, quiet hours at night, and you choose which alerts you want.

SEARCH AND DISCOVER
• Search any company, ticker or topic with suggestions as you type.
• See which companies are trending today.

SAVE AND SHARE
• Bookmark stories to read later.
• Share a story as a clean image card with a link, ready for WhatsApp and Instagram stories.

MADE FOR READING
• Light, Night or Auto theme.
• Works offline with the news you already loaded.
• No account, no sign-up, no ads.

CREDIT TO PUBLISHERS
News comes from public feeds of publishers and regulators, including Economic Times, Mint, BusinessLine, CNBC-TV18, MarketWatch, the Reserve Bank of India, SEBI and the US Federal Reserve. Every card names its publisher and links to the original article. Summaries are created automatically from the publisher's headline and description and may miss details, so always read the full story before relying on it.

NOT INVESTMENT ADVICE
FinGist is a news service. Nothing in the app is investment advice or a recommendation to buy or sell any security. FinGist is not registered with SEBI as an investment adviser or research analyst.

Questions or feedback: sandypatel8889@gmail.com
```

### Keywords (max 100, comma separated, no spaces)
```
sensex,nifty,stock,share,market,nse,bse,ipo,rbi,sebi,finance,business,invest,economy,alerts,brief
```
(Words already in the name and subtitle, such as "news", are left out because Apple counts them anyway.)

### URLs
| Field | Value |
|---|---|
| Support URL | `https://fingist-api.fingist-sandip.workers.dev/` (website home, which has the Contact link) |
| Marketing URL (optional) | same as Support URL, or leave empty |

### Other fields
| Field | Value |
|---|---|
| Version | 1.0.0 |
| Copyright | 2026 Sandip Patel |
| Routing app coverage | Not needed |

## 6. Screenshots

Required: **iPhone 6.9" display, 1320 × 2868** (or 1290 × 2796 from a Pro Max). 3 to 10 images.
No iPad screenshots are needed (the app is iPhone only).

Take them on your iPhone (Side button + Volume Up) or in the iPhone 17 Pro Max simulator (⌘S), in this order:

| # | Screen | Caption idea |
|---|---|---|
| 1 | Top stories card with a good photo | Market news in 60 words |
| 2 | ⭐ Following tab with a followed company's news | Follow your companies |
| 3 | A company alert on the lock screen | Know the moment it happens |
| 4 | More → Notifications page | Alerts on your terms |
| 5 | Search with suggestions open | Find any company or topic |
| 6 | Share image card | Share news as a story |
| 7 | Night mode card | Easy on the eyes at night |

Tips: use real, recent news, full battery, and no personal notifications on screen.

## 7. App Review Information

| Field | Value |
|---|---|
| Sign-in required | **No** (no account in the app) |
| Contact | Sandip Patel, your phone number, sandypatel8889@gmail.com |

### Notes for the reviewer
```
FinGist is a market news reader. No login is needed.

How it works: our server reads public RSS feeds from news publishers and regulators (Economic Times, Mint, BusinessLine, CNBC-TV18, MarketWatch, RBI, SEBI, US Federal Reserve). Each card shows the publisher's headline, a short summary created automatically from the headline and the feed's own description, the publisher's name, and a "Read full story" button that opens the original article. Full articles are never copied. Card photos are representative images from Unsplash/Pexels with photographer credit.

Notifications: the app asks for permission on first launch. Alerts are news only (no marketing): morning market mood, market open, evening wrap, major news and news about companies the user follows. All can be turned off in More → Notifications.

To try "Follow": tap the search icon, type "Infosys" and tap Follow. A Following tab appears.

The app gives news only, not investment advice, as stated in the app and the Terms.
```

## 8. Encryption (export compliance)

Already set in the app (`ITSAppUsesNonExemptEncryption = NO`): the app only uses standard HTTPS,
so App Store Connect will not ask any questions.

## 9. Before you press "Submit for Review"

1. **Push key**: switch Expo to the production key (`npx eas-cli@latest credentials -p ios` → production →
   Push Notifications → Use an existing push key → **4SJ6AWJQYU**). Otherwise TestFlight / App Store users get no alerts.
2. **Website**: upload the site and update the Privacy, Terms and Support URLs (here and in `app/app.json`).
3. **Server**: `cd ~/fingist/backend && npm run deploy` with the latest code.
4. **Build**: in Xcode choose **Any iOS Device (arm64)** → Product → **Archive** → Distribute App →
   App Store Connect → Upload (steps in `app/RELEASE.md`).
5. **TestFlight**: install from TestFlight, check alerts arrive, and let a few friends test for a week.
6. In the version page, select the uploaded **build**, then **Add for Review** → **Submit**.
7. After approval, put the App Store link in `app/app.json` (`iosAppStoreId`) so Rate and Share open the store page.
