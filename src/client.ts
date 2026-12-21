import { PRESETS, type PresetInfo, resolveIndicator } from "./presets.js";
import { getRegionName, NATIONAL_REGION, type RegionInfo } from "./regions.js";
import { formatTimeCode, timeSortKey } from "./time.js";

export const UPSTREAM_BASE = "https://dashboard.e-stat.go.jp/api/1.0/Json";
export const USER_AGENT = "tokei.2-38.com/1.0";

const DATA_CACHE_TTL = 21600; // 6 hours
const META_CACHE_TTL = 86400; // 24 hours

const FALLBACK_UNITS: Record<string, string> = {
  "000": "",
  "001": "%",
  "043": "組",
  "090": "人",
  "104": "倍",
  "116": "円",
  "122": "10億円",
};

export interface Observation {
  timeCode: string;
  timeLabel: string;
  value: string;
  numericValue: number | null;
  unit: string;
  unitCode: string;
  regionCode: string;
  regionName: string;
  cycle: string;
  isSeasonal: string;
  isProvisional: boolean;
}

export interface StatSeriesResult {
  indicatorCode: string;
  indicatorName: string;
  presetSlug?: string;
  statName: string;
  unit: string;
  cycle: string;
  isSeasonal: string;
  requestedRegion: RegionInfo;
  effectiveRegion: RegionInfo;
  fallbackToNational: boolean;
  totalObservations: number;
  observations: Observation[];
}

export interface RegionComparisonRow {
  rank: number;
  regionCode: string;
  regionName: string;
  timeCode: string;
  timeLabel: string;
  value: string;
  numericValue: number | null;
  unit: string;
  cycle: string;
  isSeasonal: string;
  isProvisional: boolean;
}

export interface CompareRegionsResult {
  indicatorCode: string;
  indicatorName: string;
  presetSlug?: string;
  statName: string;
  unit: string;
  cycle: string;
  isSeasonal: string;
  rows: RegionComparisonRow[];
  missingRegions: RegionInfo[];
}

export interface IndicatorSummary {
  code: string;
  name: string;
  unit: string;
  statName: string;
  cycles: string[];
  regionalRanks: string[];
  toDate?: string;
}

export interface ClientOptions {
  fetchImpl?: typeof fetch;
  useCache?: boolean;
}

interface RawDataValue {
  "@indicator"?: string;
  "@unit"?: string;
  "@stat"?: string;
  "@regionCode"?: string;
  "@time"?: string;
  "@cycle"?: string;
  "@regionRank"?: string;
  "@isSeasonal"?: string;
  "@isProvisional"?: string;
  $?: string;
}

interface RawDataObj {
  VALUE?: RawDataValue;
}

interface RawClassItem {
  "@code"?: string;
  "@name"?: string;
  "@unit"?: string;
  "@statName"?: string;
  "@toDate"?: string;
  $?: string;
  cycle?: { "@code"?: string; "@name"?: string };
  RegionalRank?: { "@code"?: string; "@name"?: string };
}

interface RawClassObj {
  "@id"?: string;
  "@code"?: string;
  "@name"?: string;
  CLASS?: RawClassItem | RawClassItem[];
}

interface RawGetDataResponse {
  GET_STATS?: {
    RESULT?: {
      status?: string;
      errorMsg?: string;
    };
    STATISTICAL_DATA?: {
      TABLE_INF?: {
        STAT_NAME?: { "@code"?: string; $?: string } | Array<{ "@code"?: string; $?: string }>;
      };
      CLASS_INF?: {
        CLASS_OBJ?: RawClassObj | RawClassObj[];
      };
      DATA_INF?: {
        DATA_OBJ?: RawDataObj | RawDataObj[];
      };
    };
  };
}

interface RawIndicatorInfoResponse {
  GET_META_INDICATOR_INF?: {
    RESULT?: { status?: string; errorMsg?: string };
    METADATA_INF?: {
      CLASS_INF?: {
        CLASS_OBJ?: RawClassObj | RawClassObj[];
      };
    };
  };
}

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function getEdgeCache(): Cache | null {
  try {
    const g = globalThis as unknown as { caches?: { default?: Cache } };
    return g.caches?.default ?? null;
  } catch {
    return null;
  }
}

let inMemoryIndicators: { data: IndicatorSummary[]; expiresAt: number } | null = null;

export function resetClientCache(): void {
  inMemoryIndicators = null;
}

function assertValidGetDataResponse(raw: unknown): asserts raw is RawGetDataResponse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Upstream MIC API returned invalid JSON structure");
  }
  const result = (raw as RawGetDataResponse).GET_STATS?.RESULT;
  const status =
    result?.status !== undefined && result?.status !== null ? String(result.status).trim() : "";
  if (status === "0") {
    const sd = (raw as RawGetDataResponse).GET_STATS?.STATISTICAL_DATA;
    if (!sd || typeof sd !== "object" || Array.isArray(sd)) {
      throw new Error("Upstream MIC API returned status 0 without STATISTICAL_DATA");
    }
    return;
  }
  if (status === "1") {
    return;
  }
  const detail = typeof result?.errorMsg === "string" ? result.errorMsg.trim() : "";
  throw new Error(
    detail
      ? `Upstream MIC API error (${status || "unknown"}): ${detail}`
      : `Upstream MIC API returned status ${status || "unknown"}`,
  );
}

async function fetchJsonWithCache<T>(
  url: string,
  ttlSeconds: number,
  options?: ClientOptions,
  validate?: (data: unknown) => void,
): Promise<T> {
  const useCache = options?.useCache !== false;
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cache = useCache ? getEdgeCache() : null;
  const cacheReq = cache ? new Request(url, { method: "GET" }) : null;

  if (cache && cacheReq) {
    try {
      const hit = await cache.match(cacheReq);
      if (hit) {
        const cached = (await hit.json()) as T;
        if (validate) {
          validate(cached);
        }
        return cached;
      }
    } catch {
      // Ignore edge cache read or validation failures and re-fetch from upstream
    }
  }

  const res = await fetchFn(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    throw new Error(`Upstream MIC API returned HTTP ${res.status}`);
  }

  const text = await res.text();
  let parsed: T;
  try {
    parsed = JSON.parse(text) as T;
  } catch {
    throw new Error("Upstream MIC API returned non-JSON response");
  }

  if (validate) {
    validate(parsed);
  }

  if (cache && cacheReq) {
    try {
      const toStore = new Response(text, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": `public, s-maxage=${ttlSeconds}`,
        },
      });
      await cache.put(cacheReq, toStore);
    } catch {
      // Ignore edge cache write failures
    }
  }

  return parsed;
}

function parseMetaFromGetData(
  sd: NonNullable<NonNullable<RawGetDataResponse["GET_STATS"]>["STATISTICAL_DATA"]>,
  preset?: PresetInfo,
): {
  indicatorName: string;
  statName: string;
  unitMap: Map<string, string>;
  regionMap: Map<string, string>;
} {
  const statNames = toArray(sd.TABLE_INF?.STAT_NAME)
    .map((s) => s.$?.trim())
    .filter((s): s is string => Boolean(s));
  const statName = statNames[0] ?? "";

  const unitMap = new Map<string, string>();
  const regionMap = new Map<string, string>();
  let indicatorName = preset?.name ?? "";

  const classObjs = toArray(sd.CLASS_INF?.CLASS_OBJ);
  for (const obj of classObjs) {
    const id = obj["@id"];
    const items = toArray(obj.CLASS);
    if (id === "indicator" && !indicatorName) {
      const first = items[0];
      if (first?.["@name"]) {
        indicatorName = first["@name"];
      }
    } else if (id === "unit") {
      for (const item of items) {
        const code = item["@code"];
        if (code !== undefined) {
          unitMap.set(code, (item.$ ?? item["@name"] ?? "").trim());
        }
      }
    } else if (id === "regionCode") {
      for (const item of items) {
        const code = item["@code"];
        const name = (item["@name"] ?? item.$ ?? "").trim();
        if (code && name) {
          regionMap.set(code, name);
        }
      }
    }
  }

  return { indicatorName, statName, unitMap, regionMap };
}

function resolveUnitText(
  unitCode: string,
  unitMap: Map<string, string>,
  preset?: PresetInfo,
): string {
  if (unitMap.has(unitCode)) {
    return unitMap.get(unitCode)!;
  }
  if (preset && preset.unit !== undefined) {
    return preset.unit;
  }
  return FALLBACK_UNITS[unitCode] ?? "";
}

function parseObservations(
  raw: RawGetDataResponse,
  preset?: PresetInfo,
): {
  status: string;
  errorMsg: string;
  indicatorName: string;
  statName: string;
  observations: Observation[];
} {
  const status = raw.GET_STATS?.RESULT?.status ?? "error";
  const errorMsg = raw.GET_STATS?.RESULT?.errorMsg ?? "";
  const sd = raw.GET_STATS?.STATISTICAL_DATA;
  if (!sd || status !== "0") {
    return {
      status,
      errorMsg,
      indicatorName: preset?.name ?? "",
      statName: "",
      observations: [],
    };
  }

  const meta = parseMetaFromGetData(sd, preset);
  const rawObjs = toArray(sd.DATA_INF?.DATA_OBJ);
  const observations: Observation[] = [];

  for (const obj of rawObjs) {
    const v = obj.VALUE;
    if (!v) continue;
    const rawVal = (v.$ ?? "").trim();
    if (!rawVal || rawVal === "-" || rawVal === "..." || rawVal === "x" || rawVal === "***") {
      continue;
    }
    const timeCode = (v["@time"] ?? "").trim();
    if (!timeCode) continue;
    const unitCode = (v["@unit"] ?? "").trim();
    const unit = resolveUnitText(unitCode, meta.unitMap, preset);
    const regionCode = (v["@regionCode"] ?? "00000").trim();
    const regionName = getRegionName(regionCode, meta.regionMap.get(regionCode));
    const num = Number(rawVal);

    observations.push({
      timeCode,
      timeLabel: formatTimeCode(timeCode),
      value: rawVal,
      numericValue: Number.isFinite(num) ? num : null,
      unit,
      unitCode,
      regionCode,
      regionName,
      cycle: (v["@cycle"] ?? "").trim(),
      isSeasonal: (v["@isSeasonal"] ?? "1").trim(),
      isProvisional: v["@isProvisional"] === "1",
    });
  }

  return {
    status,
    errorMsg,
    indicatorName: meta.indicatorName || preset?.name || "",
    statName: meta.statName,
    observations,
  };
}

function selectSeries(
  observations: Observation[],
  opts: {
    cycle?: string;
    seasonal?: string;
    preset?: PresetInfo;
  },
): { cycle: string; isSeasonal: string; items: Observation[] } {
  if (observations.length === 0) {
    return {
      cycle: opts.cycle ?? opts.preset?.defaultCycle ?? "",
      isSeasonal: opts.seasonal ?? opts.preset?.defaultSeasonal ?? "1",
      items: [],
    };
  }

  const groups = new Map<string, Observation[]>();
  for (const obs of observations) {
    const key = `${obs.cycle}|${obs.isSeasonal}`;
    const list = groups.get(key);
    if (list) list.push(obs);
    else groups.set(key, [obs]);
  }

  // 1. Exact requested cycle & seasonal
  if (opts.cycle && opts.seasonal) {
    const exact = groups.get(`${opts.cycle}|${opts.seasonal}`);
    if (exact && exact.length > 0) {
      return { cycle: opts.cycle, isSeasonal: opts.seasonal, items: exact };
    }
  }

  // 2. Filter candidate groups by requested cycle or seasonal if provided
  let candidates = [...groups.entries()];
  if (opts.cycle) {
    const byCycle = candidates.filter(([k]) => k.startsWith(`${opts.cycle}|`));
    if (byCycle.length > 0) candidates = byCycle;
  }
  if (opts.seasonal) {
    const bySeasonal = candidates.filter(([k]) => k.endsWith(`|${opts.seasonal}`));
    if (bySeasonal.length > 0) candidates = bySeasonal;
  }

  // 3. Preset default cycle/seasonal when not overridden
  if (!opts.cycle && !opts.seasonal && opts.preset) {
    const presetKey = `${opts.preset.defaultCycle}|${opts.preset.defaultSeasonal}`;
    const exactPreset = groups.get(presetKey);
    if (exactPreset && exactPreset.length > 0) {
      return {
        cycle: opts.preset.defaultCycle,
        isSeasonal: opts.preset.defaultSeasonal,
        items: exactPreset,
      };
    }
    const presetCycleOnly = candidates.filter(([k]) =>
      k.startsWith(`${opts.preset!.defaultCycle}|`),
    );
    if (presetCycleOnly.length > 0) candidates = presetCycleOnly;
  }

  // 4. Auto-select best series: finest cycle (1 > 2 > 3 > 4), prefer raw (1) unless preset wants seasonal (2)
  const preferSeasonal = opts.seasonal ?? opts.preset?.defaultSeasonal ?? "1";
  const cycleRank = (c: string): number => {
    const idx = ["1", "2", "3", "4"].indexOf(c);
    return idx === -1 ? 99 : idx;
  };

  candidates.sort(([kA, listA], [kB, listB]) => {
    const [cA = "", sA = ""] = kA.split("|");
    const [cB = "", sB = ""] = kB.split("|");
    const cDiff = cycleRank(cA) - cycleRank(cB);
    if (cDiff !== 0) return cDiff;
    const sAOk = sA === preferSeasonal ? 0 : 1;
    const sBOk = sB === preferSeasonal ? 0 : 1;
    if (sAOk !== sBOk) return sAOk - sBOk;
    return listB.length - listA.length;
  });

  const [bestKey, bestItems] = candidates[0]!;
  const [cycle = "", isSeasonal = "1"] = bestKey.split("|");
  return { cycle, isSeasonal, items: bestItems };
}

function dedupeAndSortLatest(items: Observation[], limit: number): Observation[] {
  const byTime = new Map<string, Observation>();
  for (const item of items) {
    byTime.set(item.timeCode, item);
  }
  const sorted = [...byTime.values()].sort(
    (a, b) => timeSortKey(b.timeCode) - timeSortKey(a.timeCode),
  );
  return sorted.slice(0, limit);
}

export async function fetchStatSeries(
  params: {
    indicator: string;
    region: RegionInfo;
    limit?: number;
    cycle?: string;
    seasonal?: string;
  },
  options?: ClientOptions,
): Promise<StatSeriesResult> {
  const resolved = resolveIndicator(params.indicator);
  if (!resolved) {
    throw new Error(
      `Unknown indicator "${params.indicator}". Use a preset slug/alias (e.g. population, cpi_yoy, min_wage) or a 19-digit indicator code.`,
    );
  }

  const limit = Math.max(1, Math.min(100, Math.floor(params.limit ?? 12)));
  const buildUrl = (regionCode: string) =>
    `${UPSTREAM_BASE}/getData?Lang=JP&IndicatorCode=${encodeURIComponent(resolved.code)}&RegionCode=${encodeURIComponent(regionCode)}&MetaGetFlg=Y`;

  let raw = await fetchJsonWithCache<RawGetDataResponse>(
    buildUrl(params.region.code),
    DATA_CACHE_TTL,
    options,
    assertValidGetDataResponse,
  );
  let parsed = parseObservations(raw, resolved.preset);
  let effectiveRegion = params.region;
  let fallbackToNational = false;

  if (parsed.observations.length === 0 && params.region.code !== NATIONAL_REGION.code) {
    const nationalRaw = await fetchJsonWithCache<RawGetDataResponse>(
      buildUrl(NATIONAL_REGION.code),
      DATA_CACHE_TTL,
      options,
      assertValidGetDataResponse,
    );
    const nationalParsed = parseObservations(nationalRaw, resolved.preset);
    if (nationalParsed.observations.length > 0) {
      raw = nationalRaw;
      parsed = nationalParsed;
      effectiveRegion = NATIONAL_REGION;
      fallbackToNational = true;
    }
  }

  const selected = selectSeries(parsed.observations, {
    cycle: params.cycle,
    seasonal: params.seasonal,
    preset: resolved.preset,
  });

  const latest = dedupeAndSortLatest(selected.items, limit);
  const unit = latest[0]?.unit ?? resolved.preset?.unit ?? "";

  return {
    indicatorCode: resolved.code,
    indicatorName: parsed.indicatorName || resolved.preset?.name || resolved.code,
    presetSlug: resolved.preset?.slug,
    statName: parsed.statName,
    unit,
    cycle: selected.cycle,
    isSeasonal: selected.isSeasonal,
    requestedRegion: params.region,
    effectiveRegion,
    fallbackToNational,
    totalObservations: selected.items.length,
    observations: latest,
  };
}

export async function fetchCompareRegions(
  params: {
    indicator: string;
    regions: RegionInfo[];
    cycle?: string;
    seasonal?: string;
  },
  options?: ClientOptions,
): Promise<CompareRegionsResult> {
  const resolved = resolveIndicator(params.indicator);
  if (!resolved) {
    throw new Error(
      `Unknown indicator "${params.indicator}". Use a preset slug/alias (e.g. population, min_wage, tfr) or a 19-digit indicator code.`,
    );
  }
  if (params.regions.length < 2 || params.regions.length > 10) {
    throw new Error("Please specify between 2 and 10 regions to compare.");
  }

  const regionCodes = params.regions.map((r) => r.code).join(",");
  const url = `${UPSTREAM_BASE}/getData?Lang=JP&IndicatorCode=${encodeURIComponent(resolved.code)}&RegionCode=${encodeURIComponent(regionCodes)}&MetaGetFlg=Y`;

  const raw = await fetchJsonWithCache<RawGetDataResponse>(
    url,
    DATA_CACHE_TTL,
    options,
    assertValidGetDataResponse,
  );
  const parsed = parseObservations(raw, resolved.preset);

  // Group observations by regionCode
  const byRegion = new Map<string, Observation[]>();
  for (const obs of parsed.observations) {
    const list = byRegion.get(obs.regionCode);
    if (list) list.push(obs);
    else byRegion.set(obs.regionCode, [obs]);
  }

  // Find a common (cycle, isSeasonal) shared by as many returned regions as possible
  const seriesCoverage = new Map<string, number>();
  for (const obsList of byRegion.values()) {
    const seenKeys = new Set(obsList.map((o) => `${o.cycle}|${o.isSeasonal}`));
    for (const k of seenKeys) {
      seriesCoverage.set(k, (seriesCoverage.get(k) ?? 0) + 1);
    }
  }

  let chosenCycle = params.cycle ?? "";
  let chosenSeasonal = params.seasonal ?? "";

  if (!chosenCycle || !chosenSeasonal) {
    const preferCycle = params.cycle ?? resolved.preset?.defaultCycle ?? "";
    const preferSeasonal = params.seasonal ?? resolved.preset?.defaultSeasonal ?? "1";
    const cycleRank = (c: string): number => {
      const idx = ["1", "2", "3", "4"].indexOf(c);
      return idx === -1 ? 99 : idx;
    };

    const keys = [...seriesCoverage.entries()].filter(([k]) => {
      const [c, s] = k.split("|");
      if (params.cycle && c !== params.cycle) return false;
      if (params.seasonal && s !== params.seasonal) return false;
      return true;
    });

    keys.sort(([kA, countA], [kB, countB]) => {
      // Maximize number of regions covered first
      if (countB !== countA) return countB - countA;
      const [cA = "", sA = ""] = kA.split("|");
      const [cB = "", sB = ""] = kB.split("|");
      if (preferCycle) {
        const pA = cA === preferCycle ? 0 : 1;
        const pB = cB === preferCycle ? 0 : 1;
        if (pA !== pB) return pA - pB;
      }
      const cDiff = cycleRank(cA) - cycleRank(cB);
      if (cDiff !== 0) return cDiff;
      const sAOk = sA === preferSeasonal ? 0 : 1;
      const sBOk = sB === preferSeasonal ? 0 : 1;
      return sAOk - sBOk;
    });

    if (keys[0]) {
      const [c = "", s = "1"] = keys[0][0].split("|");
      chosenCycle = c;
      chosenSeasonal = s;
    }
  }

  const rows: RegionComparisonRow[] = [];
  const missingRegions: RegionInfo[] = [];

  for (const reg of params.regions) {
    const obsList = byRegion.get(reg.code) ?? [];
    if (obsList.length === 0) {
      missingRegions.push(reg);
      continue;
    }
    const matchingSeries = obsList.filter(
      (o) =>
        (!chosenCycle || o.cycle === chosenCycle) &&
        (!chosenSeasonal || o.isSeasonal === chosenSeasonal),
    );
    const pool = matchingSeries.length > 0 ? matchingSeries : obsList;
    const latest = dedupeAndSortLatest(pool, 1)[0];
    if (!latest) {
      missingRegions.push(reg);
      continue;
    }
    rows.push({
      rank: 0,
      regionCode: reg.code,
      regionName: reg.name !== reg.code ? reg.name : latest.regionName,
      timeCode: latest.timeCode,
      timeLabel: latest.timeLabel,
      value: latest.value,
      numericValue: latest.numericValue,
      unit: latest.unit,
      cycle: latest.cycle,
      isSeasonal: latest.isSeasonal,
      isProvisional: latest.isProvisional,
    });
  }

  // Sort descending by numericValue (non-numeric last)
  rows.sort((a, b) => {
    if (a.numericValue === null && b.numericValue === null) return 0;
    if (a.numericValue === null) return 1;
    if (b.numericValue === null) return -1;
    return b.numericValue - a.numericValue;
  });
  rows.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  const unit = rows[0]?.unit ?? resolved.preset?.unit ?? "";

  return {
    indicatorCode: resolved.code,
    indicatorName: parsed.indicatorName || resolved.preset?.name || resolved.code,
    presetSlug: resolved.preset?.slug,
    statName: parsed.statName,
    unit,
    cycle: chosenCycle || rows[0]?.cycle || "",
    isSeasonal: chosenSeasonal || rows[0]?.isSeasonal || "1",
    rows,
    missingRegions,
  };
}

const EN_TO_JP_HINTS: Record<string, string[]> = {
  gdp: ["国内総生産", "gdp"],
  cpi: ["消費者物価"],
  inflation: ["消費者物価"],
  price: ["物価"],
  prices: ["物価"],
  population: ["人口"],
  pop: ["人口"],
  aging: ["65歳以上", "高齢"],
  elderly: ["65歳以上", "高齢"],
  unemployment: ["失業"],
  job: ["求人", "就業", "雇用"],
  jobs: ["求人", "就業", "雇用"],
  labor: ["労働", "就業"],
  wage: ["賃金", "給与"],
  wages: ["賃金", "給与"],
  salary: ["賃金", "給与"],
  birth: ["出生"],
  births: ["出生"],
  fertility: ["出生率"],
  death: ["死亡"],
  deaths: ["死亡"],
  marriage: ["婚姻"],
  divorce: ["離婚"],
  household: ["世帯"],
  income: ["収入", "所得"],
  spending: ["消費支出"],
  trade: ["貿易", "輸出", "輸入"],
  export: ["輸出"],
  import: ["輸入"],
  tourism: ["宿泊"],
  hotel: ["宿泊"],
  crime: ["犯罪", "刑法犯"],
  education: ["学校", "児童", "生徒", "学生"],
  medical: ["医療", "病院", "医師"],
  doctor: ["医師"],
  housing: ["住宅"],
  land: ["面積", "地価"],
  tax: ["税"],
  energy: ["電力", "エネルギー"],
};

export async function fetchAllIndicators(
  options?: ClientOptions,
): Promise<IndicatorSummary[]> {
  const useCache = options?.useCache !== false;
  const now = Date.now();
  if (useCache && inMemoryIndicators && inMemoryIndicators.expiresAt > now) {
    return inMemoryIndicators.data;
  }

  const cache = useCache ? getEdgeCache() : null;
  const compactCacheReq = cache
    ? new Request("https://tokei.2-38.com/__cache/indicators-compact/v1", { method: "GET" })
    : null;

  if (cache && compactCacheReq) {
    try {
      const hit = await cache.match(compactCacheReq);
      if (hit) {
        const data = (await hit.json()) as unknown;
        if (Array.isArray(data) && data.length > 0) {
          inMemoryIndicators = {
            data: data as IndicatorSummary[],
            expiresAt: now + META_CACHE_TTL * 1000,
          };
          return data as IndicatorSummary[];
        }
      }
    } catch {
      // Ignore cache miss/error
    }
  }

  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const res = await fetchFn(`${UPSTREAM_BASE}/getIndicatorInfo?Lang=JP`, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Upstream MIC indicator metadata returned HTTP ${res.status}`);
  }
  const text = await res.text();
  let raw: RawIndicatorInfoResponse;
  try {
    raw = JSON.parse(text) as RawIndicatorInfoResponse;
  } catch {
    throw new Error("Upstream MIC indicator metadata returned non-JSON response");
  }
  const result = raw.GET_META_INDICATOR_INF?.RESULT;
  const status = result?.status !== undefined ? String(result.status).trim() : "";
  if (status !== "0") {
    const detail = result?.errorMsg?.trim();
    throw new Error(
      detail
        ? `Upstream MIC indicator metadata error (${status || "unknown"}): ${detail}`
        : `Upstream MIC indicator metadata returned status ${status || "unknown"}`,
    );
  }
  const classObjs = toArray(raw.GET_META_INDICATOR_INF?.METADATA_INF?.CLASS_INF?.CLASS_OBJ);

  const compact: IndicatorSummary[] = [];
  for (const obj of classObjs) {
    const code = (obj["@code"] ?? "").trim();
    const name = (obj["@name"] ?? "").trim();
    if (!code || !name) continue;
    const cls = toArray(obj.CLASS);
    const unit = cls.find((c) => c["@unit"])?.["@unit"] ?? "";
    const statName = cls.find((c) => c["@statName"])?.["@statName"] ?? "";
    const cycles = [...new Set(cls.map((c) => c.cycle?.["@code"]).filter((x): x is string => Boolean(x)))];
    const regionalRanks = [
      ...new Set(cls.map((c) => c.RegionalRank?.["@code"]).filter((x): x is string => Boolean(x))),
    ];
    const toDates = cls.map((c) => c["@toDate"]).filter((x): x is string => Boolean(x));
    const hasOpenEnd = toDates.some((d) => d.startsWith("9999"));
    const toDate = hasOpenEnd ? "9999" : toDates.sort().at(-1);

    compact.push({
      code,
      name,
      unit,
      statName,
      cycles,
      regionalRanks,
      toDate,
    });
  }

  if (compact.length === 0) {
    throw new Error("Upstream MIC indicator metadata returned no indicators");
  }

  if (useCache) {
    inMemoryIndicators = { data: compact, expiresAt: now + META_CACHE_TTL * 1000 };
    if (cache && compactCacheReq) {
      try {
        await cache.put(
          compactCacheReq,
          new Response(JSON.stringify(compact), {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": `public, s-maxage=${META_CACHE_TTL}`,
            },
          }),
        );
      } catch {
        // Ignore edge cache put errors
      }
    }
  }

  return compact;
}

const PRESET_CODES = new Set(PRESETS.map((p) => p.code));
const DISCONTINUED_MARKER_RE = /(?:廃止|更新停止|参考|旧基準)/;

export function parseIndicatorBaseYear(name: string): number | null {
  const match = name.normalize("NFKC").match(/(\d{4})年基準/);
  if (!match) return null;
  const year = Number(match[1]);
  return Number.isFinite(year) && year >= 1900 && year <= 2100 ? year : null;
}

function scoreBaseYear(baseYear: number | null): number {
  if (baseYear === null) return 0;
  if (baseYear >= 2020) {
    // 2020 -> +25, 2025 -> +40, newer -> up to +70
    return Math.min(70, 25 + (baseYear - 2020) * 3);
  }
  if (baseYear > 2015) {
    // 2019 -> -15 .. 2016 -> -30 (below non-base-year 0, above <=2015)
    return -15 - (2019 - baseYear) * 5;
  }
  // Obsolete base years (<= 2015): strongly penalized relative to >= 2020 and no-base-year
  // 2015 -> -45, 2011 -> -61, 2010 -> -65, 2005 -> -85, 2000 -> -105, older -> down to -145
  return Math.max(-145, -45 - (2015 - baseYear) * 4);
}

export function scoreIndicator(
  item: IndicatorSummary,
  normalizedQuery: string,
  terms: readonly string[],
): number | null {
  const nameNorm = item.name.normalize("NFKC");
  const nameLower = nameNorm.toLowerCase();
  const statNorm = item.statName.normalize("NFKC");
  const haystack = `${nameNorm} ${statNorm} ${item.code} ${item.unit}`.toLowerCase();

  let score = 0;
  let allMatchedInName = terms.length > 0;

  for (const term of terms) {
    let bestTermScore = 0;
    let termInName = false;

    if (haystack.includes(term)) {
      if (nameLower === term) {
        bestTermScore = 100;
        termInName = true;
      } else if (nameLower.startsWith(term)) {
        bestTermScore = 40;
        termInName = true;
      } else if (nameLower.includes(term)) {
        bestTermScore = 20;
        termInName = true;
      } else {
        bestTermScore = 8;
      }
    } else {
      const expansions = EN_TO_JP_HINTS[term];
      if (expansions) {
        for (const jp of expansions) {
          if (nameLower === jp) {
            bestTermScore = Math.max(bestTermScore, 80);
            termInName = true;
          } else if (nameLower.startsWith(jp)) {
            bestTermScore = Math.max(bestTermScore, 32);
            termInName = true;
          } else if (nameLower.includes(jp)) {
            bestTermScore = Math.max(bestTermScore, 18);
            termInName = true;
          } else if (haystack.includes(jp)) {
            bestTermScore = Math.max(bestTermScore, 6);
          }
        }
      }
    }

    if (bestTermScore === 0) return null;
    if (!termInName) allMatchedInName = false;
    score += bestTermScore;
  }

  // Multi-token match quality bonuses
  if (terms.length > 1) {
    if (nameLower === normalizedQuery) score += 60;
    else if (nameLower.startsWith(normalizedQuery)) score += 20;
    else if (nameLower.includes(normalizedQuery)) score += 10;
    if (allMatchedInName) score += 10;
  }

  // Curated flagship preset boost
  if (PRESET_CODES.has(item.code)) score += 22;

  // Base-year recency preference (2025 > 2020 > no-base-year > 2015 > 2010 > 2005 > 2000 > older)
  score += scoreBaseYear(parseIndicatorBaseYear(nameNorm));

  // Prefer currently active indicators (toDate === "9999") and prefecture-level coverage
  if (item.toDate === "9999") score += 15;
  if (item.regionalRanks.includes("3")) score += 4;

  // Demote discontinued or reference series
  if (DISCONTINUED_MARKER_RE.test(nameNorm) || DISCONTINUED_MARKER_RE.test(statNorm)) {
    score -= 60;
  }

  return score;
}

export function rankIndicators(
  indicators: readonly IndicatorSummary[],
  query: string,
  limit = 15,
): { totalMatches: number; items: IndicatorSummary[] } {
  const normalizedQuery = query.normalize("NFKC").trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const terms = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const scored: Array<{ item: IndicatorSummary; score: number; nameLength: number }> = [];

  for (const item of indicators) {
    const score = scoreIndicator(item, normalizedQuery, terms);
    if (score === null) continue;
    scored.push({
      item,
      score,
      nameLength: item.name.normalize("NFKC").trim().length,
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.nameLength - b.nameLength ||
      a.item.code.localeCompare(b.item.code),
  );

  return {
    totalMatches: scored.length,
    items: scored.slice(0, safeLimit).map((s) => s.item),
  };
}

export async function searchIndicators(
  query: string,
  limit = 15,
  options?: ClientOptions,
): Promise<{ totalMatches: number; totalIndicators: number; items: IndicatorSummary[] }> {
  const all = await fetchAllIndicators(options);
  const ranked = rankIndicators(all, query, limit);

  return {
    totalMatches: ranked.totalMatches,
    totalIndicators: all.length,
    items: ranked.items,
  };
}
