export type PresetCategory =
  | "population"
  | "births"
  | "prices"
  | "labor"
  | "wages"
  | "economy";

export interface PresetInfo {
  slug: string;
  code: string;
  name: string;
  category: PresetCategory;
  unit: string;
  defaultCycle: "1" | "2" | "3" | "4";
  defaultSeasonal: "1" | "2";
  scope: "prefecture" | "national";
  note?: string;
  aliases: readonly string[];
}

export const CATEGORY_LABELS: Record<PresetCategory, string> = {
  population: "人口・高齢化",
  births: "出生・死亡・婚姻",
  prices: "物価 (CPI)",
  labor: "雇用・労働",
  wages: "賃金",
  economy: "経済・家計 (GDP)",
};

export const PRESETS: readonly PresetInfo[] = [
  {
    slug: "population",
    code: "0201010000000010000",
    name: "総人口（総数）",
    category: "population",
    unit: "人",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["総人口", "人口", "pop", "total_population"],
  },
  {
    slug: "aging_rate",
    code: "0201010010000020030",
    name: "総人口に占める割合（65歳以上・高齢化率）",
    category: "population",
    unit: "%",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["高齢化率", "65歳以上", "高齢者割合", "aging", "elderly_ratio"],
  },
  {
    slug: "births",
    code: "0203010000000010000",
    name: "出生数",
    category: "births",
    unit: "人",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["出生数", "出生", "birth", "新生児"],
  },
  {
    slug: "tfr",
    code: "0203010010000020010",
    name: "合計特殊出生率",
    category: "births",
    unit: "",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["合計特殊出生率", "出生率", "少子化", "fertility", "fertility_rate"],
  },
  {
    slug: "deaths",
    code: "0203020000000010000",
    name: "死亡数",
    category: "births",
    unit: "人",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["死亡数", "死亡", "death"],
  },
  {
    slug: "marriages",
    code: "0203070000000010010",
    name: "婚姻件数",
    category: "births",
    unit: "組",
    defaultCycle: "3",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["婚姻件数", "婚姻数", "結婚", "marriage"],
  },
  {
    slug: "cpi_yoy",
    code: "0703010501010030000",
    name: "消費者物価指数（総合・前年同月比、2020年基準）",
    category: "prices",
    unit: "%",
    defaultCycle: "1",
    defaultSeasonal: "1",
    scope: "national",
    note: "全国値（都道府県別データなし）",
    aliases: ["消費者物価", "消費者物価指数", "物価", "インフレ", "インフレ率", "cpi", "inflation"],
  },
  {
    slug: "core_cpi_yoy",
    code: "0703010501010030010",
    name: "消費者物価指数（生鮮食品を除く総合・前年同月比、2020年基準）",
    category: "prices",
    unit: "%",
    defaultCycle: "1",
    defaultSeasonal: "1",
    scope: "national",
    note: "全国値（都道府県別データなし）",
    aliases: ["コアCPI", "コアcpi", "生鮮食品を除く総合", "core_cpi", "core-cpi"],
  },
  {
    slug: "cpi_index",
    code: "0703010501010090000",
    name: "消費者物価指数（総合・2020年基準指数）",
    category: "prices",
    unit: "",
    defaultCycle: "1",
    defaultSeasonal: "1",
    scope: "national",
    note: "2020年=100、全国値",
    aliases: ["物価指数", "CPI指数", "cpi_level"],
  },
  {
    slug: "unemployment",
    code: "0301010000020020010",
    name: "完全失業率（男女計）",
    category: "labor",
    unit: "%",
    defaultCycle: "1",
    defaultSeasonal: "2",
    scope: "national",
    note: "全国値・季節調整値",
    aliases: ["完全失業率", "失業率", "失業", "unemployment_rate"],
  },
  {
    slug: "job_openings",
    code: "0301020001000010010",
    name: "有効求人倍率",
    category: "labor",
    unit: "倍",
    defaultCycle: "1",
    defaultSeasonal: "2",
    scope: "prefecture",
    note: "季節調整値",
    aliases: ["有効求人倍率", "求人倍率", "jobs", "job_ratio"],
  },
  {
    slug: "min_wage",
    code: "0302140000000010010",
    name: "地域別最低賃金",
    category: "wages",
    unit: "円",
    defaultCycle: "4",
    defaultSeasonal: "1",
    scope: "prefecture",
    aliases: ["最低賃金", "地域別最低賃金", "最賃", "minimum_wage", "wage"],
  },
  {
    slug: "gdp_nominal",
    code: "0705010501000010000",
    name: "国内総生産（支出側・名目、2020年基準）",
    category: "economy",
    unit: "10億円",
    defaultCycle: "2",
    defaultSeasonal: "2",
    scope: "national",
    note: "全国値・季節調整済年率",
    aliases: ["名目GDP", "国内総生産", "gdp", "nominal_gdp"],
  },
  {
    slug: "gdp_real",
    code: "0705020501000010000",
    name: "国内総生産（支出側・実質、2020年基準）",
    category: "economy",
    unit: "10億円",
    defaultCycle: "2",
    defaultSeasonal: "2",
    scope: "national",
    note: "全国値・季節調整済年率",
    aliases: ["実質GDP", "real_gdp"],
  },
  {
    slug: "gdp_real_qoq",
    code: "0705020501000040000",
    name: "実質GDP成長率（前期比・2020年基準）",
    category: "economy",
    unit: "%",
    defaultCycle: "2",
    defaultSeasonal: "2",
    scope: "national",
    note: "全国値・季節調整値",
    aliases: ["GDP成長率", "実質GDP前期比", "経済成長率", "gdp_growth"],
  },
  {
    slug: "household_spending",
    code: "0704010101000010000",
    name: "二人以上の世帯 消費支出",
    category: "economy",
    unit: "円",
    defaultCycle: "1",
    defaultSeasonal: "1",
    scope: "national",
    note: "全国値",
    aliases: ["消費支出", "家計消費", "家計支出", "household"],
  },
];

function normalizeIndicatorKey(input: string): string {
  return input
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

const PRESET_LOOKUP = new Map<string, PresetInfo>();
const PRESET_BY_CODE = new Map<string, PresetInfo>();

for (const preset of PRESETS) {
  PRESET_BY_CODE.set(preset.code, preset);
  PRESET_LOOKUP.set(normalizeIndicatorKey(preset.slug), preset);
  PRESET_LOOKUP.set(normalizeIndicatorKey(preset.name), preset);
  for (const alias of preset.aliases) {
    PRESET_LOOKUP.set(normalizeIndicatorKey(alias), preset);
  }
}

export type ResolvedIndicator =
  | { kind: "preset"; code: string; preset: PresetInfo }
  | { kind: "code"; code: string; preset?: PresetInfo };

export function resolveIndicator(input: string): ResolvedIndicator | null {
  const trimmed = input.normalize("NFKC").trim();
  if (!trimmed) return null;

  if (/^\d{19}$/.test(trimmed)) {
    const preset = PRESET_BY_CODE.get(trimmed);
    return preset
      ? { kind: "preset", code: trimmed, preset }
      : { kind: "code", code: trimmed };
  }

  const preset = PRESET_LOOKUP.get(normalizeIndicatorKey(trimmed));
  if (preset) {
    return { kind: "preset", code: preset.code, preset };
  }
  return null;
}

export function filterPresetsByCategory(category?: string): readonly PresetInfo[] {
  if (!category || !category.trim()) return PRESETS;
  const key = category.normalize("NFKC").trim().toLowerCase();
  const jpMap: Record<string, PresetCategory> = {
    人口: "population",
    高齢化: "population",
    出生: "births",
    死亡: "births",
    婚姻: "births",
    物価: "prices",
    cpi: "prices",
    雇用: "labor",
    労働: "labor",
    賃金: "wages",
    経済: "economy",
    gdp: "economy",
    家計: "economy",
  };
  const resolved = (jpMap[key] ?? key) as PresetCategory;
  return PRESETS.filter((p) => p.category === resolved);
}
