import type {
  CompareRegionsResult,
  IndicatorSummary,
  StatSeriesResult,
} from "./client.js";
import { CATEGORY_LABELS, type PresetInfo } from "./presets.js";
import { REGIONS } from "./regions.js";
import { formatCycle, formatSeasonal, formatValueWithUnit } from "./time.js";

function escapePipe(text: string): string {
  return text.replace(/\|/g, "\\|");
}

function formatRegionalRankSummary(ranks: string[]): string {
  const labels: string[] = [];
  if (ranks.includes("2")) labels.push("全国");
  if (ranks.includes("3")) labels.push("都道府県");
  if (ranks.includes("4")) labels.push("市区町村");
  return labels.length > 0 ? labels.join("/") : "-";
}

export function formatStatSeriesMarkdown(result: StatSeriesResult): string {
  const lines: string[] = [];
  const regionLabel = `${result.effectiveRegion.name} (${result.effectiveRegion.code})`;
  const titleUnit = result.unit ? ` [${result.unit}]` : "";
  lines.push(`# ${result.indicatorName}${titleUnit} — ${regionLabel}`);

  const metaParts = [
    `指標コード: \`${result.indicatorCode}\``,
    result.presetSlug ? `プリセット: \`${result.presetSlug}\`` : null,
    result.statName ? `統計: ${result.statName}` : null,
    result.cycle ? formatCycle(result.cycle) : null,
    result.isSeasonal === "2" ? formatSeasonal(result.isSeasonal) : null,
  ].filter(Boolean);
  lines.push(metaParts.join(" / "));

  if (result.fallbackToNational) {
    lines.push(
      `> 注: ${result.requestedRegion.name} (${result.requestedRegion.code}) のデータはこの指標では未提供のため、全国 (00000) のデータを表示しています。`,
    );
  }

  if (result.observations.length === 0) {
    lines.push("");
    lines.push("該当データが見つかりませんでした。地域コードや指標コードを確認してください。");
    return lines.join("\n");
  }

  const latest = result.observations[0]!;
  const latestProv = latest.isProvisional ? " (概算)" : "";
  lines.push(
    `**最新値**: ${latest.timeLabel} = **${formatValueWithUnit(latest.value, latest.unit)}**${latestProv}`,
  );
  lines.push("");
  lines.push("| 時点 | 値 |");
  lines.push("| --- | ---: |");
  for (const obs of result.observations) {
    const prov = obs.isProvisional ? " (概算)" : "";
    lines.push(`| ${obs.timeLabel} | ${formatValueWithUnit(obs.value, obs.unit)}${prov} |`);
  }
  lines.push("");
  lines.push(`出典: 総務省統計局「統計ダッシュボード」 (全${result.totalObservations}件中 最新${result.observations.length}件)`);
  return lines.join("\n");
}

export function formatCompareRegionsMarkdown(result: CompareRegionsResult): string {
  const lines: string[] = [];
  const titleUnit = result.unit ? ` [${result.unit}]` : "";
  lines.push(`# 地域比較: ${result.indicatorName}${titleUnit}`);

  const metaParts = [
    `指標コード: \`${result.indicatorCode}\``,
    result.presetSlug ? `プリセット: \`${result.presetSlug}\`` : null,
    result.statName ? `統計: ${result.statName}` : null,
    result.cycle ? formatCycle(result.cycle) : null,
    result.isSeasonal === "2" ? formatSeasonal(result.isSeasonal) : null,
  ].filter(Boolean);
  lines.push(metaParts.join(" / "));
  lines.push("");

  if (result.rows.length === 0) {
    lines.push("指定された地域の比較データが見つかりませんでした。全国のみの指標は `全国 (00000)` で取得してください。");
    return lines.join("\n");
  }

  lines.push("| 順位 | 地域 | 時点 | 値 |");
  lines.push("| ---: | --- | --- | ---: |");
  for (const row of result.rows) {
    const prov = row.isProvisional ? " (概算)" : "";
    lines.push(
      `| ${row.rank} | ${escapePipe(row.regionName)} (${row.regionCode}) | ${row.timeLabel} | ${formatValueWithUnit(row.value, row.unit)}${prov} |`,
    );
  }

  if (result.missingRegions.length > 0) {
    const missingText = result.missingRegions
      .map((r) => `${r.name}(${r.code})`)
      .join("、");
    lines.push("");
    lines.push(`> データなし: ${missingText}`);
  }

  lines.push("");
  lines.push("出典: 総務省統計局「統計ダッシュボード」");
  return lines.join("\n");
}

export function formatIndicatorsMarkdown(
  query: string,
  totalMatches: number,
  totalIndicators: number,
  items: IndicatorSummary[],
): string {
  const lines: string[] = [];
  lines.push(`# 統計指標検索: "${query}" (${totalMatches}件 / 全${totalIndicators}件)`);
  lines.push("");
  if (items.length === 0) {
    lines.push("一致する指標が見つかりませんでした。キーワードを短くするか日本語で検索してください。");
    return lines.join("\n");
  }
  lines.push("| 指標コード | 指標名 | 単位 | 地域 | 統計名 |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const item of items) {
    lines.push(
      `| \`${item.code}\` | ${escapePipe(item.name)} | ${escapePipe(item.unit || "-")} | ${formatRegionalRankSummary(item.regionalRanks)} | ${escapePipe(item.statName || "-")} |`,
    );
  }
  lines.push("");
  lines.push("`get_stat` や `compare_regions` に19桁の指標コードをそのまま渡せます。");
  return lines.join("\n");
}

export function formatPresetsMarkdown(
  presets: readonly PresetInfo[],
  category?: string,
): string {
  const lines: string[] = [];
  const heading = category
    ? `# 統計プリセット一覧 (category: ${category})`
    : "# 主要な日本の公的統計プリセット一覧";
  lines.push(heading);
  lines.push("");
  if (presets.length === 0) {
    lines.push("該当カテゴリのプリセットがありません。カテゴリ: `population`, `births`, `prices`, `labor`, `wages`, `economy`");
    return lines.join("\n");
  }
  lines.push("| slug | 指標名 | 単位 | 対象地域 | カテゴリ |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const p of presets) {
    const scope = p.scope === "prefecture" ? "全国・47都道府県" : "全国のみ";
    lines.push(
      `| \`${p.slug}\` | ${escapePipe(p.name)} | ${escapePipe(p.unit || "-")} | ${scope} | ${CATEGORY_LABELS[p.category]} |`,
    );
  }
  lines.push("");
  lines.push("日本語エイリアス（例: `総人口`, `消費者物価`, `最低賃金`, `実質GDP`）や19桁コードも直接指定できます。");
  return lines.join("\n");
}

export function formatRegionsMarkdown(): string {
  const lines: string[] = [];
  lines.push("# 対応地域コード一覧 (全国 + 47都道府県)");
  lines.push("");
  lines.push("| コード | 地域名 | ローマ字 |");
  lines.push("| --- | --- | --- |");
  for (const r of REGIONS) {
    lines.push(`| \`${r.code}\` | ${r.name} | ${r.romaji} |`);
  }
  return lines.join("\n");
}
