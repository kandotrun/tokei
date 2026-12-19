export interface RegionInfo {
  code: string;
  name: string;
  shortName: string;
  romaji: string;
  aliases?: readonly string[];
}

export const REGIONS: readonly RegionInfo[] = [
  { code: "00000", name: "全国", shortName: "全国", romaji: "japan", aliases: ["jp", "all", "nationwide", "national", "日本", "ぜんこく"] },
  { code: "01000", name: "北海道", shortName: "北海道", romaji: "hokkaido", aliases: ["ほっかいどう", "hokkaidou"] },
  { code: "02000", name: "青森県", shortName: "青森", romaji: "aomori", aliases: ["あおもり"] },
  { code: "03000", name: "岩手県", shortName: "岩手", romaji: "iwate", aliases: ["いわて"] },
  { code: "04000", name: "宮城県", shortName: "宮城", romaji: "miyagi", aliases: ["みやぎ"] },
  { code: "05000", name: "秋田県", shortName: "秋田", romaji: "akita", aliases: ["あきた"] },
  { code: "06000", name: "山形県", shortName: "山形", romaji: "yamagata", aliases: ["やまがた"] },
  { code: "07000", name: "福島県", shortName: "福島", romaji: "fukushima", aliases: ["ふくしま", "hukushima"] },
  { code: "08000", name: "茨城県", shortName: "茨城", romaji: "ibaraki", aliases: ["いばらき"] },
  { code: "09000", name: "栃木県", shortName: "栃木", romaji: "tochigi", aliases: ["とちぎ", "totigi"] },
  { code: "10000", name: "群馬県", shortName: "群馬", romaji: "gunma", aliases: ["ぐんま", "gumma"] },
  { code: "11000", name: "埼玉県", shortName: "埼玉", romaji: "saitama", aliases: ["さいたま"] },
  { code: "12000", name: "千葉県", shortName: "千葉", romaji: "chiba", aliases: ["ちば", "tiba"] },
  { code: "13000", name: "東京都", shortName: "東京", romaji: "tokyo", aliases: ["とうきょう", "toukyou"] },
  { code: "14000", name: "神奈川県", shortName: "神奈川", romaji: "kanagawa", aliases: ["かながわ"] },
  { code: "15000", name: "新潟県", shortName: "新潟", romaji: "niigata", aliases: ["にいがた"] },
  { code: "16000", name: "富山県", shortName: "富山", romaji: "toyama", aliases: ["とやま"] },
  { code: "17000", name: "石川県", shortName: "石川", romaji: "ishikawa", aliases: ["いしかわ", "isikawa"] },
  { code: "18000", name: "福井県", shortName: "福井", romaji: "fukui", aliases: ["ふくい", "hukui"] },
  { code: "19000", name: "山梨県", shortName: "山梨", romaji: "yamanashi", aliases: ["やまなし", "yamanasi"] },
  { code: "20000", name: "長野県", shortName: "長野", romaji: "nagano", aliases: ["ながの"] },
  { code: "21000", name: "岐阜県", shortName: "岐阜", romaji: "gifu", aliases: ["ぎふ", "gihu"] },
  { code: "22000", name: "静岡県", shortName: "静岡", romaji: "shizuoka", aliases: ["しずおか", "sizuoka"] },
  { code: "23000", name: "愛知県", shortName: "愛知", romaji: "aichi", aliases: ["あいち", "aiti"] },
  { code: "24000", name: "三重県", shortName: "三重", romaji: "mie", aliases: ["みえ"] },
  { code: "25000", name: "滋賀県", shortName: "滋賀", romaji: "shiga", aliases: ["しが", "siga"] },
  { code: "26000", name: "京都府", shortName: "京都", romaji: "kyoto", aliases: ["きょうと", "kyouto"] },
  { code: "27000", name: "大阪府", shortName: "大阪", romaji: "osaka", aliases: ["おおさか", "oosaka"] },
  { code: "28000", name: "兵庫県", shortName: "兵庫", romaji: "hyogo", aliases: ["ひょうご", "hyougo"] },
  { code: "29000", name: "奈良県", shortName: "奈良", romaji: "nara", aliases: ["なら"] },
  { code: "30000", name: "和歌山県", shortName: "和歌山", romaji: "wakayama", aliases: ["わかやま"] },
  { code: "31000", name: "鳥取県", shortName: "鳥取", romaji: "tottori", aliases: ["とっとり"] },
  { code: "32000", name: "島根県", shortName: "島根", romaji: "shimane", aliases: ["しまね", "simane"] },
  { code: "33000", name: "岡山県", shortName: "岡山", romaji: "okayama", aliases: ["おかやま"] },
  { code: "34000", name: "広島県", shortName: "広島", romaji: "hiroshima", aliases: ["ひろしま", "hirosima"] },
  { code: "35000", name: "山口県", shortName: "山口", romaji: "yamaguchi", aliases: ["やまぐち", "yamaguti"] },
  { code: "36000", name: "徳島県", shortName: "徳島", romaji: "tokushima", aliases: ["とくしま", "tokusima"] },
  { code: "37000", name: "香川県", shortName: "香川", romaji: "kagawa", aliases: ["かがわ"] },
  { code: "38000", name: "愛媛県", shortName: "愛媛", romaji: "ehime", aliases: ["えひめ"] },
  { code: "39000", name: "高知県", shortName: "高知", romaji: "kochi", aliases: ["こうち", "kouchi", "koti"] },
  { code: "40000", name: "福岡県", shortName: "福岡", romaji: "fukuoka", aliases: ["ふくおか", "hukuoka"] },
  { code: "41000", name: "佐賀県", shortName: "佐賀", romaji: "saga", aliases: ["さが"] },
  { code: "42000", name: "長崎県", shortName: "長崎", romaji: "nagasaki", aliases: ["ながさき"] },
  { code: "43000", name: "熊本県", shortName: "熊本", romaji: "kumamoto", aliases: ["くまもと"] },
  { code: "44000", name: "大分県", shortName: "大分", romaji: "oita", aliases: ["おおいた", "ooita"] },
  { code: "45000", name: "宮崎県", shortName: "宮崎", romaji: "miyazaki", aliases: ["みやざき"] },
  { code: "46000", name: "鹿児島県", shortName: "鹿児島", romaji: "kagoshima", aliases: ["かごしま", "kagosima"] },
  { code: "47000", name: "沖縄県", shortName: "沖縄", romaji: "okinawa", aliases: ["おきなわ"] },
];

export const NATIONAL_REGION: RegionInfo = REGIONS[0]!;

function normalizeRegionKey(input: string): string {
  return input
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/(prefecture|pref|ken|fu|to)$/i, (m, _g, offset, full) => {
      // Strip English suffix like "hiroshimaken" / "tokyoprefecture" / "tokyoto", but never strip "kyoto" or "tokyo"
      if (m === "prefecture" || m === "pref") return "";
      if (m === "ken" && offset > 2) return "";
      if (m === "fu" && full !== "gifu" && offset > 2) return "";
      if (m === "to" && (full === "tokyoto" || full === "toukyouto")) return "";
      return m;
    });
}

const REGION_BY_CODE = new Map<string, RegionInfo>();
const REGION_LOOKUP = new Map<string, RegionInfo>();

for (const r of REGIONS) {
  REGION_BY_CODE.set(r.code, r);
  REGION_LOOKUP.set(normalizeRegionKey(r.code), r);
  REGION_LOOKUP.set(normalizeRegionKey(r.name), r);
  REGION_LOOKUP.set(normalizeRegionKey(r.shortName), r);
  REGION_LOOKUP.set(normalizeRegionKey(r.romaji), r);
  if (r.aliases) {
    for (const a of r.aliases) {
      REGION_LOOKUP.set(normalizeRegionKey(a), r);
    }
  }
}

export function resolveRegion(input?: string | null): RegionInfo | null {
  if (input === undefined || input === null || input.trim() === "") {
    return NATIONAL_REGION;
  }
  const normalized = input.normalize("NFKC").trim();
  if (/^\d{5}$/.test(normalized)) {
    const known = REGION_BY_CODE.get(normalized);
    if (known) return known;
    // Allow official 5-digit municipality / regional codes (e.g. 13100 東京都区部)
    return {
      code: normalized,
      name: normalized,
      shortName: normalized,
      romaji: normalized,
    };
  }
  return REGION_LOOKUP.get(normalizeRegionKey(normalized)) ?? null;
}

export function resolveRegions(
  input: string | readonly string[],
): { regions: RegionInfo[]; invalid: string[] } {
  const segments = Array.isArray(input)
    ? input.flatMap((s) => String(s).split(/[,、，]+/))
    : String(input).split(/[,、，]+/);

  const regions: RegionInfo[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  const pushRegion = (resolved: RegionInfo) => {
    if (!seen.has(resolved.code)) {
      seen.add(resolved.code);
      regions.push(resolved);
    }
  };

  for (const seg of segments) {
    const trimmed = seg.trim();
    if (!trimmed) continue;
    const direct = resolveRegion(trimmed);
    if (direct) {
      pushRegion(direct);
      continue;
    }
    if (/\s+/.test(trimmed)) {
      const tokens = trimmed.split(/\s+/).filter(Boolean);
      const tokenResults = tokens.map((tok) => ({ tok, resolved: resolveRegion(tok) }));
      if (tokenResults.some((r) => r.resolved !== null)) {
        for (const { tok, resolved } of tokenResults) {
          if (resolved) pushRegion(resolved);
          else invalid.push(tok);
        }
        continue;
      }
    }
    invalid.push(trimmed);
  }
  return { regions, invalid };
}

export function getRegionName(code: string, fallbackName?: string): string {
  return REGION_BY_CODE.get(code)?.name ?? fallbackName ?? code;
}
