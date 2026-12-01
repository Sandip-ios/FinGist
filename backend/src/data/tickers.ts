/**
 * Ticker master list used to validate symbols suggested by the AI.
 *
 * THIS IS A SMALL SEED (large caps only). Run `npm run update-tickers` to
 * replace the NSE part with the full official equity list from NSE.
 * A symbol not in this list is dropped (the company name is still shown).
 */
export const NSE_SYMBOLS: Record<string, string> = {
  RELIANCE: 'Reliance Industries', TCS: 'Tata Consultancy Services', HDFCBANK: 'HDFC Bank', ICICIBANK: 'ICICI Bank',
  INFY: 'Infosys', SBIN: 'State Bank of India', BHARTIARTL: 'Bharti Airtel', ITC: 'ITC', HINDUNILVR: 'Hindustan Unilever',
  LT: 'Larsen & Toubro', KOTAKBANK: 'Kotak Mahindra Bank', AXISBANK: 'Axis Bank', BAJFINANCE: 'Bajaj Finance',
  BAJAJFINSV: 'Bajaj Finserv', 'BAJAJ-AUTO': 'Bajaj Auto', MARUTI: 'Maruti Suzuki', 'M&M': 'Mahindra & Mahindra',
  SUNPHARMA: 'Sun Pharmaceutical', HCLTECH: 'HCL Technologies', WIPRO: 'Wipro', TECHM: 'Tech Mahindra',
  TITAN: 'Titan Company', ASIANPAINT: 'Asian Paints', ULTRACEMCO: 'UltraTech Cement', NESTLEIND: 'Nestle India',
  NTPC: 'NTPC', POWERGRID: 'Power Grid Corporation', ONGC: 'Oil & Natural Gas Corporation', COALINDIA: 'Coal India',
  TATASTEEL: 'Tata Steel', JSWSTEEL: 'JSW Steel', HINDALCO: 'Hindalco Industries', ADANIENT: 'Adani Enterprises',
  ADANIPORTS: 'Adani Ports and SEZ', GRASIM: 'Grasim Industries', CIPLA: 'Cipla', DRREDDY: "Dr. Reddy's Laboratories",
  APOLLOHOSP: 'Apollo Hospitals', EICHERMOT: 'Eicher Motors', HEROMOTOCO: 'Hero MotoCorp', BEL: 'Bharat Electronics',
  TRENT: 'Trent', SHRIRAMFIN: 'Shriram Finance', SBILIFE: 'SBI Life Insurance', HDFCLIFE: 'HDFC Life Insurance',
  TATACONSUM: 'Tata Consumer Products', JIOFIN: 'Jio Financial Services', ETERNAL: 'Eternal (Zomato)', INDUSINDBK: 'IndusInd Bank',
  INDIGO: 'InterGlobe Aviation', HAL: 'Hindustan Aeronautics', DMART: 'Avenue Supermarts', VEDL: 'Vedanta', IOC: 'Indian Oil Corporation',
  BPCL: 'Bharat Petroleum', GAIL: 'GAIL (India)', BANKBARODA: 'Bank of Baroda', PNB: 'Punjab National Bank', CANBK: 'Canara Bank',
  IRCTC: 'IRCTC', IRFC: 'Indian Railway Finance Corporation', LICI: 'Life Insurance Corporation of India', DLF: 'DLF',
  PIDILITIND: 'Pidilite Industries', DABUR: 'Dabur India', BRITANNIA: 'Britannia Industries', SIEMENS: 'Siemens',
  ABB: 'ABB India', TATAPOWER: 'Tata Power', ADANIGREEN: 'Adani Green Energy', ADANIPOWER: 'Adani Power', PAYTM: 'One 97 Communications (Paytm)',
  NYKAA: 'FSN E-Commerce (Nykaa)', POLICYBZR: 'PB Fintech (Policybazaar)', YESBANK: 'Yes Bank', IDEA: 'Vodafone Idea',
  ZYDUSLIFE: 'Zydus Lifesciences', LUPIN: 'Lupin', DIVISLAB: "Divi's Laboratories", MUTHOOTFIN: 'Muthoot Finance',
  CHOLAFIN: 'Cholamandalam Investment', HAVELLS: 'Havells India', GODREJCP: 'Godrej Consumer Products', BHEL: 'Bharat Heavy Electricals',
  SAIL: 'Steel Authority of India', NMDC: 'NMDC', RECLTD: 'REC', PFC: 'Power Finance Corporation', MAZDOCK: 'Mazagon Dock Shipbuilders',
  // Popular mid-caps and PSUs (more names for search suggestions and following).
  IDFCFIRSTB: 'IDFC First Bank', PARAS: 'Paras Defence and Space Technologies', BDL: 'Bharat Dynamics',
  COCHINSHIP: 'Cochin Shipyard', GRSE: 'Garden Reach Shipbuilders', DATAPATTNS: 'Data Patterns',
  BEML: 'BEML', SOLARINDS: 'Solar Industries India', RVNL: 'Rail Vikas Nigam',
  IRCON: 'IRCON International', RAILTEL: 'RailTel Corporation', HUDCO: 'Housing and Urban Development Corporation',
  IREDA: 'Indian Renewable Energy Development Agency', NHPC: 'NHPC', SJVN: 'SJVN',
  SUZLON: 'Suzlon Energy', INOXWIND: 'Inox Wind', WAAREEENER: 'Waaree Energies',
  PREMIERENE: 'Premier Energies', HINDPETRO: 'Hindustan Petroleum', OIL: 'Oil India',
  PETRONET: 'Petronet LNG', HINDZINC: 'Hindustan Zinc', NATIONALUM: 'National Aluminium',
  JINDALSTEL: 'Jindal Steel', JSWENERGY: 'JSW Energy', UNIONBANK: 'Union Bank of India',
  INDIANB: 'Indian Bank', BANKINDIA: 'Bank of India', IDBI: 'IDBI Bank',
  FEDERALBNK: 'Federal Bank', BANDHANBNK: 'Bandhan Bank', AUBANK: 'AU Small Finance Bank',
  RBLBANK: 'RBL Bank', KARURVYSYA: 'Karur Vysya Bank', IDFC: 'IDFC',
  LICHSGFIN: 'LIC Housing Finance', PNBHOUSING: 'PNB Housing Finance', MANAPPURAM: 'Manappuram Finance',
  ABCAPITAL: 'Aditya Birla Capital', BAJAJHLDNG: 'Bajaj Holdings', ICICIPRULI: 'ICICI Prudential Life Insurance',
  ICICIGI: 'ICICI Lombard General Insurance', SBICARD: 'SBI Cards and Payment Services', HDFCAMC: 'HDFC Asset Management',
  'NAM-INDIA': 'Nippon Life India Asset Management', CDSL: 'Central Depository Services', BSE: 'BSE',
  MCX: 'Multi Commodity Exchange', ANGELONE: 'Angel One', CAMS: 'Computer Age Management Services',
  GODREJPROP: 'Godrej Properties', LODHA: 'Macrotech Developers (Lodha)', OBEROIRLTY: 'Oberoi Realty',
  PRESTIGE: 'Prestige Estates', PHOENIXLTD: 'Phoenix Mills', POLYCAB: 'Polycab India',
  KEI: 'KEI Industries', DIXON: 'Dixon Technologies', VOLTAS: 'Voltas',
  BLUESTARCO: 'Blue Star', CROMPTON: 'Crompton Greaves Consumer Electricals', BERGEPAINT: 'Berger Paints',
  MARICO: 'Marico', COLPAL: 'Colgate-Palmolive (India)', VBL: 'Varun Beverages',
  UNITDSPR: 'United Spirits', UBL: 'United Breweries', JUBLFOOD: 'Jubilant FoodWorks',
  PAGEIND: 'Page Industries', ASHOKLEY: 'Ashok Leyland', TVSMOTOR: 'TVS Motor',
  BOSCHLTD: 'Bosch', MOTHERSON: 'Samvardhana Motherson', EXIDEIND: 'Exide Industries',
  MRF: 'MRF', APOLLOTYRE: 'Apollo Tyres', BHARATFORG: 'Bharat Forge',
  AUROPHARMA: 'Aurobindo Pharma', BIOCON: 'Biocon', TORNTPHARM: 'Torrent Pharmaceuticals',
  ALKEM: 'Alkem Laboratories', GLENMARK: 'Glenmark Pharmaceuticals', MANKIND: 'Mankind Pharma',
  MAXHEALTH: 'Max Healthcare', FORTIS: 'Fortis Healthcare', LTIM: 'LTIMindtree',
  MPHASIS: 'Mphasis', PERSISTENT: 'Persistent Systems', COFORGE: 'Coforge',
  KPITTECH: 'KPIT Technologies', TATAELXSI: 'Tata Elxsi', OFSS: 'Oracle Financial Services Software',
  NAUKRI: 'Info Edge (Naukri)', DELHIVERY: 'Delhivery', SWIGGY: 'Swiggy',
  HYUNDAI: 'Hyundai Motor India', OLAELEC: 'Ola Electric', TATACOMM: 'Tata Communications',
  TATACHEM: 'Tata Chemicals', TATAINVEST: 'Tata Investment Corporation', TATATECH: 'Tata Technologies',
  INDHOTEL: 'Indian Hotels', VOLTAMP: 'Voltamp Transformers', CGPOWER: 'CG Power and Industrial Solutions',
  CUMMINSIND: 'Cummins India', THERMAX: 'Thermax', KAYNES: 'Kaynes Technology',
  ADANIENSOL: 'Adani Energy Solutions', ADANITOTAL: 'Adani Total Gas', AMBUJACEM: 'Ambuja Cements',
  ACC: 'ACC', SHREECEM: 'Shree Cement', DALBHARAT: 'Dalmia Bharat',
  JKCEMENT: 'JK Cement', UPL: 'UPL', PIIND: 'PI Industries',
  SRF: 'SRF', DEEPAKNTR: 'Deepak Nitrite', NAVINFLUOR: 'Navin Fluorine',
  ZEEL: 'Zee Entertainment', SUNTV: 'Sun TV Network', PVRINOX: 'PVR INOX',
  IEX: 'Indian Energy Exchange', CONCOR: 'Container Corporation of India',
};

export const GLOBAL_SYMBOLS: Record<string, string> = {
  AAPL: 'Apple', MSFT: 'Microsoft', NVDA: 'Nvidia', GOOGL: 'Alphabet', GOOG: 'Alphabet', AMZN: 'Amazon', META: 'Meta Platforms',
  TSLA: 'Tesla', 'BRK.B': 'Berkshire Hathaway', AVGO: 'Broadcom', JPM: 'JPMorgan Chase', V: 'Visa', MA: 'Mastercard',
  WMT: 'Walmart', XOM: 'Exxon Mobil', UNH: 'UnitedHealth', JNJ: 'Johnson & Johnson', ORCL: 'Oracle', NFLX: 'Netflix',
  AMD: 'Advanced Micro Devices', INTC: 'Intel', COST: 'Costco', BAC: 'Bank of America', GS: 'Goldman Sachs', MS: 'Morgan Stanley',
  WFC: 'Wells Fargo', C: 'Citigroup', DIS: 'Walt Disney', BA: 'Boeing', CVX: 'Chevron', KO: 'Coca-Cola', PEP: 'PepsiCo',
  PFE: 'Pfizer', LLY: 'Eli Lilly', NKE: 'Nike', CRM: 'Salesforce', ADBE: 'Adobe', QCOM: 'Qualcomm', IBM: 'IBM', UBER: 'Uber',
  PLTR: 'Palantir', TSM: 'Taiwan Semiconductor', ASML: 'ASML', BABA: 'Alibaba', SHEL: 'Shell', TM: 'Toyota', SONY: 'Sony',
  INFY: 'Infosys (ADR)', WIT: 'Wipro (ADR)', HDB: 'HDFC Bank (ADR)', IBN: 'ICICI Bank (ADR)', MU: 'Micron', COIN: 'Coinbase',
};

export function isKnownSymbol(symbol: string, exchange: string | null): boolean {
  const s = symbol.toUpperCase();
  const ex = (exchange ?? '').toUpperCase();
  if (ex === 'NSE' || ex === 'BSE') return s in NSE_SYMBOLS;
  if (ex) return s in GLOBAL_SYMBOLS;
  return s in NSE_SYMBOLS || s in GLOBAL_SYMBOLS;
}
