export const SKILL_NAME = "tokei-mcp";
export const SKILL_URI = "skill://tokei-mcp/SKILL.md";
export const SKILL_URL = "https://tokei.2-38.com/skill.md";
export const SKILL_VERSION = "1.0.0";
export const SKILL_AUTHOR = "Kan Ninomiya / kandotrun";
export const SKILL_LICENSE = "MIT";
export const SKILL_DESCRIPTION =
  "Fetch official Japanese government statistics (population, CPI, GDP, unemployment, minimum wage, births, aging rate, and ~5,800 MIC Statistics Dashboard indicators) via tokei.2-38.com read-only MCP tools.";

// Mirrored byte-for-byte with skills/tokei-mcp/SKILL.md (asserted in Vitest)
export const SKILL_MD = `---
name: tokei-mcp
description: Fetch official Japanese government statistics (population, CPI, GDP, unemployment, minimum wage, births, aging rate, and ~5,800 MIC Statistics Dashboard indicators) via tokei.2-38.com read-only MCP tools.
license: MIT
metadata:
  version: "1.0.0"
  author: "Kan Ninomiya / kandotrun"
---

# tokei-mcp (総務省 統計ダッシュボード MCP)

\`https://tokei.2-38.com/mcp\` は、総務省統計局「統計ダッシュボード API」の公的統計データを AI エージェント向けにトークン効率良く配信する **認証不要・読み取り専用** の Streamable HTTP MCP サーバーです。

## いつ使うか

- 日本の最新公的統計（人口・高齢化率・消費者物価指数 CPI・実質/名目 GDP・完全失業率・有効求人倍率・地域別最低賃金・出生数・合計特殊出生率・婚姻件数・消費支出など）を正確な出典付きで調べたいとき
- 複数の都道府県間で最新値をランキング比較したいとき
- 約5,800系列の公式統計から該当する19桁の指標コードを検索し、時系列を取得したいとき

## MCP ツール一覧 (全4ツール・readOnly)

1. **\`get_stat(indicator, region?, limit?)\`**
   - プリセット slug・日本語エイリアス・19桁指標コードのいずれかで時系列データを取得します。
   - \`region\`: 省略時は \`全国\` (\`00000\`)。都道府県名 (\`広島県\` / \`広島\` / \`hiroshima\`) や5桁コード (\`34000\`) を指定できます。
   - \`limit\`: 最新件数（既定 \`12\`、最大 \`100\`）。
   - 全国のみ提供の指標（CPI・GDP・完全失業率など）に都道府県を指定した場合、自動で全国データにフォールバックし注記します。
2. **\`compare_regions(indicator, regions)\`**
   - 2〜10地域の最新値を単一の上流リクエストで取得し、降順ランキング表として返します。
   - 例: \`indicator: "min_wage"\`, \`regions: ["東京都", "大阪府", "広島県", "沖縄県"]\`
3. **\`search_indicators(query, limit?)\`**
   - 約5,800の公式統計指標から日本語・英語キーワード（スペース区切り AND 検索）で19桁指標コードを検索します。
4. **\`list_presets(category?)\`**
   - よく使う統計プリセット一覧を表示します（カテゴリ: \`population\`, \`births\`, \`prices\`, \`labor\`, \`wages\`, \`economy\`）。

## 主要プリセット早見表

| slug | 日本語エイリアス例 | 対象地域 |
| --- | --- | --- |
| \`population\` | \`総人口\`, \`人口\` | 全国・47都道府県 |
| \`aging_rate\` | \`高齢化率\`, \`65歳以上\` | 全国・47都道府県 |
| \`births\` | \`出生数\` | 全国・47都道府県 |
| \`tfr\` | \`合計特殊出生率\`, \`出生率\` | 全国・47都道府県 |
| \`deaths\` | \`死亡数\` | 全国・47都道府県 |
| \`marriages\` | \`婚姻件数\` | 全国・47都道府県 |
| \`cpi_yoy\` | \`消費者物価\`, \`物価\`, \`インフレ\` | 全国のみ |
| \`core_cpi_yoy\` | \`コアCPI\` | 全国のみ |
| \`cpi_index\` | \`物価指数\` | 全国のみ |
| \`unemployment\` | \`完全失業率\`, \`失業率\` | 全国のみ |
| \`job_openings\` | \`有効求人倍率\`, \`求人倍率\` | 全国・47都道府県 |
| \`min_wage\` | \`最低賃金\` | 全国・47都道府県 |
| \`gdp_nominal\` | \`名目GDP\`, \`国内総生産\` | 全国のみ |
| \`gdp_real\` | \`実質GDP\` | 全国のみ |
| \`gdp_real_qoq\` | \`GDP成長率\`, \`経済成長率\` | 全国のみ |
| \`household_spending\` | \`消費支出\`, \`家計消費\` | 全国のみ |

## 推奨ワークフロー

1. 定番統計なら **\`get_stat\`** または **\`compare_regions\`** を直接呼ぶ（例: \`get_stat({ indicator: "cpi_yoy" })\`）。
2. プリセットにない指標（例: 外国人宿泊者数、刑法犯認知件数、医師数など）は **\`search_indicators\`** で19桁コードを調べ、そのコードを **\`get_stat\`** / **\`compare_regions\`** に渡す。
3. 回答時は必ず **時点**（例: \`2026年10月\`、\`2024年度\`）、**単位**（\`%\`, \`円\`, \`人\`, \`倍\` など）、および **出典（総務省統計局「統計ダッシュボード」）** を明記する。

## REST API 併用（curl 等が必要な場合）

- \`GET https://tokei.2-38.com/v1/presets?format=md\`
- \`GET https://tokei.2-38.com/v1/stats/min_wage.md?region=広島県&limit=5\`
- \`GET https://tokei.2-38.com/v1/compare?indicator=min_wage&regions=東京都,大阪府,広島県&format=md\`
- \`GET https://tokei.2-38.com/v1/indicators?q=消費者物価&limit=10&format=md\`
- \`GET https://tokei.2-38.com/v1/regions\`

## Feedback & Bug Reports

If you encounter a bug, upstream error, or missing capability while using this MCP server, submit structured feedback via the public MCP at \`https://kan.2-38.com/mcp\` (\`get_feedback_challenge\` -> \`submit_feedback\` with \`project: "kandotrun/tokei"\`).
Docs & REST API: \`https://kan.2-38.com/feedback\` (EN: \`https://kan.2-38.com/en/feedback\`) / Agent skill: \`https://kan.2-38.com/SKILL.md\`.
Do not include personal data, secrets, or API keys in feedback submissions.
`;

export interface SkillMetadata {
  name: string;
  description: string;
  uri: string;
  url: string;
  mimeType: "text/markdown";
  license: string;
  version: string;
  author: string;
  digest: string;
  byteLength: number;
}

let cachedSkillMeta: SkillMetadata | null = null;

export async function getSkillMetadata(): Promise<SkillMetadata> {
  if (cachedSkillMeta) return cachedSkillMeta;
  const bytes = new TextEncoder().encode(SKILL_MD);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  cachedSkillMeta = {
    name: SKILL_NAME,
    description: SKILL_DESCRIPTION,
    uri: SKILL_URI,
    url: SKILL_URL,
    mimeType: "text/markdown",
    license: SKILL_LICENSE,
    version: SKILL_VERSION,
    author: SKILL_AUTHOR,
    digest: `sha256:${hex}`,
    byteLength: bytes.byteLength,
  };
  return cachedSkillMeta;
}
