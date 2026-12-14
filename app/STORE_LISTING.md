# FinGist: App Store listing

Copy each field into App Store Connect (https://appstoreconnect.apple.com → Apps → + New App).
Character limits are Apple's; every text below fits.

---

## 1. New App form

| Field | Value |
|---|---|
| Platform | iOS |
| Name (max 30) | **FinGist: Stock Market News** (26) |
| Primary language | English (India) — or English (U.S.) if you want one listing worldwide |
| Bundle ID | com.sandippatel.fingist |
| SKU | fingist-ios-001 |
| User access | Full access |

## 2. App Information

| Field | Value |
|---|---|
| Subtitle (max 30) | **Share Market & Business News** (28) |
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
New: follow the companies you care about and get an alert when there is news about them. Plus an evening wrap after the Indian market closes.
```

### Description (max 4000)
```
Stock market news made short and simple. FinGist turns the day's share market and business news into quick cards: the publisher's headline, a 30 to 50 word summary in plain English, and a link to the full article.

QUICK MARKET NEWS
• One story per card. Swipe up for the next story, swipe left or right to change topic.
• Topics: Top stories, Markets, Stocks, Earnings, IPO, Economy, Policy, Banking, Commodities, Corporate actions and Global markets.
• Indian share market, global markets, or both: you choose.
• Each card shows the category, the companies involved, the tone of the news and how important it is.

FOLLOW YOUR COMPANIES
• Follow the listed companies you care about.
• Their news collects in your own Following tab.
• Get an alert when there is news about them.

MARKET ALERTS ON YOUR TERMS
• Morning market mood before the Indian market opens.
• Market open updates for India and the US.
• Evening wrap after the Indian market closes.
• Alerts for major market news, such as interest rate decisions and big market moves.
• Other important news is spaced out, alerts are quiet at night, and you choose which alerts you get.

SEARCH AND DISCOVER
• Search any company, stock symbol or topic, with suggestions as you type.
• See which companies are in the news today.

SAVE AND SHARE
• Bookmark stories to read later.
• Share a story as a clean image card with a link.

EASY TO READ
• Light, Night or Auto theme.
• News you have loaded stays available offline.
• No account, no sign-up and no ads.

CREDIT TO PUBLISHERS
News comes from the public news feeds of business publishers, central banks and market regulators. Every card names its publisher and links to the original article. Summaries are created automatically from the publisher's headline and description and may miss details, so please read the full story before relying on it.

NOT INVESTMENT ADVICE
FinGist is a news app. Nothing in it is investment advice or a recommendation to buy or sell any security. FinGist is not registered with SEBI as an investment adviser or research analyst.

Questions or feedback: sandypatel8889@gmail.com
```

### Keywords (max 100, comma separated, no spaces)
From version 1.1 (98 characters), adds "short", "summary" and "quick" so searches like "market short news",
"share market summary" and "quick market news" match fully:
```
short,summary,quick,finance,economy,ipo,earnings,invest,equity,money,alerts,headlines,india,global
```
Version 1.0 used: `finance,economy,ipo,earnings,invest,investing,equity,money,alerts,brief,headlines,daily,india,global`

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

Ready-made: `app/store-assets/FinGist-1.jpg` … `FinGist-5.jpg` (1290 × 2796 JPEG, no transparency,
accepted for the iPhone 6.9" slot). Made from real iPhone screenshots of the app. Upload in this order:

| # | Label · Headline | Screen |
|---|---|---|
| 1 | STOCK MARKET NEWS · Market news in 60 words | Markets card |
| 2 | FOLLOW COMPANIES · Follow the stocks you care about | ⭐ Following tab |
| 3 | GLOBAL MARKETS · Dalal Street to Wall Street | Global tab, Night theme |
| 4 | SMART SEARCH · Find any company fast | Search suggestions |
| 5 | MARKET ALERTS · Alerts that matter | Notifications settings |

The first 3 screenshots show in search results, so they carry the main keywords
(stock market news, follow stocks, global markets). Apple also reads text in screenshots.

To remake them (e.g. with fresh news or full-resolution captures): put iPhone screenshots
(Side button + Volume Up, sent to the Mac by AirDrop) in `app/store-assets/raw/` as raw1.png … raw5.png
in the order above, then run `node app/store-assets/frame.js` (needs `npx playwright install chromium` once).
Headlines and labels are at the top of `frame.js`. No iPad screenshots are needed.

## 7. App Review Information

| Field | Value |
|---|---|
| Sign-in required | **No** (no account in the app) |
| Contact | Sandip Patel, your phone number, sandypatel8889@gmail.com |

### Notes for the reviewer
```
FinGist is a market news reader. No login is needed.

How it works: our server reads public RSS feeds from news publishers and regulators (Economic Times, Times of India, Mint, Hindustan Times, Indian Express, BusinessLine, CNBC-TV18, MarketWatch, BBC, RBI, SEBI, US Federal Reserve, Bank of England). Each card shows the publisher's headline, a short summary created automatically from the headline and the feed's own description, the publisher's name, and a "Read full story" button that opens the original article. Full articles are never copied. Card photos are representative images from Unsplash/Pexels with photographer credit.

New in 1.1:
- When several publishers report the same news, the card lists their headlines under "More on this story". Each headline shows its publisher's name and opens that publisher's original article. Busy stories (for example a large company's results) usually show this on the first few cards.
- Read stories are marked "Read", and a "Continue where you left off" button appears after a break.
- The rating request uses Apple's standard review prompt (SKStoreReviewController) only after regular use. It offers no reward.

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

---

## 10. Policy check (why this text should pass review)

| Apple rule | How the listing follows it |
|---|---|
| 2.3.7 No other brands' trademarks in name, subtitle or keywords | No publisher, exchange, index or company names in name, subtitle, keywords or promotional text. The description only says "business publishers, central banks and market regulators". SEBI is mentioned only in the legally required disclaimer. |
| 2.3.1 / 2.3.3 Accurate metadata and screenshots | Every feature described exists. Screenshots are real app screens, not mock-ups; no fake notifications. No claims like "#1", "best", "fastest" or "real-time". |
| 2.3.10 No other platforms | No mention of Android or Play Store. |
| 5.2 Intellectual property | Headlines with credit and a link to the original; no full articles; licensed photos with credit. Explained in the review notes. |
| 3.1 Payments | No purchases, so nothing to declare. |
| 4.5.4 Push notifications | Not required to use the app; opt-in; no marketing or ads in alerts; every type can be turned off. |
| 5.1.1 Privacy | Privacy policy link works; data answers match the policy; no account, so no account-deletion requirement. |
| Financial apps | Clear "not investment advice" text; no trading, tips, price targets or SEBI-regulated services; listed under News first. |

## 11. Search (ASO) notes

- On the App Store only the **name, subtitle and keywords** are searched (and your in-app purchase names).
  Together they cover (from 1.1): fingist, stock, market, news, share, business, short, summary, quick, finance,
  economy, ipo, earnings, invest, equity, money, alerts, headlines, india, global. Apple also combines
  words across these fields, so "share market news", "business news app", "stock market alerts" and
  "india stock news" all match.
- A word is never repeated across these fields, because a repeat adds nothing.
- The description is not used by App Store search, but Google indexes it for web search, so it uses
  plain phrases people type: "stock market news", "share market", "business news", "market alerts".
- Ranking for broad terms ("market news") depends mostly on downloads, ratings and app age, not only on matching.
  New apps start low and climb over weeks; installs that come from a search raise the app for that term.
  The app asks for a rating with the system popup (from 1.1) once someone has used it on 5+ days and read 15+ stories.
- After launch, change the keywords every few weeks based on App Store Connect → Analytics → Sources
  (search terms are shown there), without a new build: keywords change with a new version, promotional text any time.
