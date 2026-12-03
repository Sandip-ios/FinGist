import type { Source } from '../types';

/**
 * News sources. Only headline, link and the feed's own short description are used.
 * Full articles are never copied; readers open the original via "Read More".
 *
 * Feed URLs change from time to time: run `npm run eval -- --no-ai` to see which
 * ones respond, and disable or fix any that fail.
 */
export const SOURCES: Source[] = [
  // ---- India: market news ----
  { id: 'et-markets', name: 'Economic Times', url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms', region: 'india', kind: 'news', pollMinutes: 2, enabled: true },
  { id: 'et-stocks', name: 'Economic Times', url: 'https://economictimes.indiatimes.com/markets/stocks/news/rssfeeds/2146842.cms', region: 'india', kind: 'news', pollMinutes: 2, enabled: true },
  { id: 'mint-markets', name: 'Mint', url: 'https://www.livemint.com/rss/markets', region: 'india', kind: 'news', pollMinutes: 3, enabled: true },
  { id: 'hbl-markets', name: 'BusinessLine', url: 'https://www.thehindubusinessline.com/markets/feeder/default.rss', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'cnbctv18-market', name: 'CNBC-TV18', url: 'https://www.cnbctv18.com/commonfeeds/v1/cne/rss/market.xml', region: 'india', kind: 'news', pollMinutes: 3, enabled: true },

  { id: 'et-economy', name: 'Economic Times', url: 'https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'et-ipo', name: 'Economic Times', url: 'https://economictimes.indiatimes.com/markets/ipos/fpos/rssfeeds/14655708.cms', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'mint-companies', name: 'Mint', url: 'https://www.livemint.com/rss/companies', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'mint-economy', name: 'Mint', url: 'https://www.livemint.com/rss/economy', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'hbl-companies', name: 'BusinessLine', url: 'https://www.thehindubusinessline.com/companies/feeder/default.rss', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'hbl-economy', name: 'BusinessLine', url: 'https://www.thehindubusinessline.com/economy/feeder/default.rss', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'cnbctv18-economy', name: 'CNBC-TV18', url: 'https://www.cnbctv18.com/commonfeeds/v1/cne/rss/economy.xml', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'cnbctv18-business', name: 'CNBC-TV18', url: 'https://www.cnbctv18.com/commonfeeds/v1/cne/rss/business.xml', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },

  // Added after scripts/check-feeds.ts (robots.txt allows readers, feed answers FinGistBot, fresh items).
  { id: 'ht-business', name: 'Hindustan Times', url: 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'ie-business', name: 'Indian Express', url: 'https://indianexpress.com/section/business/feed/', region: 'india', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'toi-business', name: 'Times of India', url: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms', region: 'india', kind: 'news', pollMinutes: 4, enabled: true },

  // ---- India: regulators ----
  { id: 'rbi-press', name: 'RBI', url: 'https://www.rbi.org.in/pressreleases_rss.xml', region: 'india', kind: 'regulator', pollMinutes: 4, enabled: true },
  { id: 'rbi-notifications', name: 'RBI', url: 'https://www.rbi.org.in/notifications_rss.xml', region: 'india', kind: 'regulator', pollMinutes: 15, enabled: true },
  { id: 'sebi', name: 'SEBI', url: 'https://www.sebi.gov.in/sebirss.xml', region: 'india', kind: 'regulator', pollMinutes: 15, enabled: true },

  // ---- Global ----
  { id: 'mw-top', name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories', region: 'global', kind: 'news', pollMinutes: 3, enabled: true },
  { id: 'mw-bulletins', name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_bulletins', region: 'global', kind: 'news', pollMinutes: 3, enabled: true },
  { id: 'bbc-business', name: 'BBC', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', region: 'global', kind: 'news', pollMinutes: 5, enabled: true },
  { id: 'boe-news', name: 'Bank of England', url: 'https://www.bankofengland.co.uk/rss/news', region: 'global', kind: 'regulator', pollMinutes: 15, enabled: true },
  { id: 'fed-press', name: 'US Federal Reserve', url: 'https://www.federalreserve.gov/feeds/press_all.xml', region: 'global', kind: 'regulator', pollMinutes: 4, enabled: true },

  // Only feeds that allow automated readers are listed. Exchange filings (BSE/NSE) block automated
  // access; they need licensed data or the exchange's permission before they can be added.
];

export const USER_AGENT = 'Mozilla/5.0 (compatible; FinGistBot/0.1; news aggregator that links to the original source)';
