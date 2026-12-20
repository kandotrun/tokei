# tokei (`tokei.2-38.com`)

総務省統計局「[統計ダッシュボード API](https://dashboard.e-stat.go.jp/)」（人口・消費者物価指数・GDP・雇用・最低賃金・出生数など約5,800の公的統計指標）を、AI エージェント向けに **コンパクト Markdown / JSON** および **SEP-2640 (`Skills over MCP`) 準拠 Read-Only Streamable HTTP MCP** で配信する Cloudflare Workers + Hono API です。

- **認証不要 (Auth: None)** / **読み取り専用 (Read-Only)**
- **47都道府県 + 全国** の日本語名・ローマ字・5桁コード解決を内蔵
- **16種類の主要統計プリセット** + 約5,800指標のキーワード検索
- **`tools/list` 1,800文字以下** & 返却 Markdown 最適化による高いトークン効率

---

## MCP クライアント接続

エンドポイント: `https://tokei.2-38.com/mcp`（Discovery: `https://tokei.2-38.com/.well-known/mcp.json`）

### Claude Code
```bash
claude mcp add --transport http tokei https://tokei.2-38.com/mcp
```

### Codex CLI
```bash
codex mcp add tokei --url https://tokei.2-38.com/mcp
```

### Gemini CLI
```bash
gemini mcp add --transport http tokei https://tokei.2-38.com/mcp
```

### Orca / 汎用 Streamable HTTP JSON 設定
```json
{
  "mcpServers": {
    "tokei": {
      "type": "http",
      "url": "https://tokei.2-38.com/mcp"
    }
  }
}
```

---

## Skills over MCP (SEP-2640) & Agent Skills

`tokei.2-38.com` は公式 **SEP-2640 (`io.modelcontextprotocol/skills`)** に対応しています。

- **MCP 経由**: `skills/list`, `skills/get`, `resources/list`, `resources/read` (`skill://tokei-mcp/SKILL.md`)
- **HTTP 直接取得**: `GET https://tokei.2-38.com/skill.md`（[`skills/tokei-mcp/SKILL.md`](skills/tokei-mcp/SKILL.md) とバイト完全一致）
- **Agent Skills CLI 導入**:
  ```bash
  npx skills add kandotrun/tokei
  ```

### AI エージェントにそのまま貼る導入プロンプト

```text
日本の公的統計（人口・CPI・GDP・失業率・最低賃金・出生数など約5,800指標）を調べられる読み取り専用MCPサーバー「tokei」を接続してください。

- MCP Endpoint (Streamable HTTP, 認証不要): https://tokei.2-38.com/mcp
- Skill (SEP-2640 / Agent Skill): https://tokei.2-38.com/skill.md
- CLI での Skill 導入: npx skills add kandotrun/tokei

接続後、動作確認として東京都・大阪府・広島県の地域別最低賃金を比較して表示してください。
```

---

## MCP ツール一覧 (全4ツール・Read-Only)

| ツール | 引数 | 説明 |
| --- | --- | --- |
| `get_stat` | `indicator`, `region?`, `limit?` | プリセット slug・日本語エイリアス・19桁コードの時系列を取得 |
| `compare_regions` | `indicator`, `regions` | 2〜10地域の最新値を単一リクエストで取得し降順ランキング比較 |
| `search_indicators` | `query`, `limit?` | 約5,800公式指標を日本語・英語キーワード（AND 検索）で検索 |
| `list_presets` | `category?` | 主要プリセット一覧（`population`, `births`, `prices`, `labor`, `wages`, `economy`） |

---

## REST API & `curl` 例

JSON のほか `?format=md` / `.md` / `Accept: text/markdown` でコンパクトな Markdown を返します。

```bash
# 主要プリセット一覧 (Markdown)
curl -s "https://tokei.2-38.com/v1/presets?format=md"

# 広島県の総人口（最新5年・Markdown）
curl -s "https://tokei.2-38.com/v1/stats/population.md?region=広島県&limit=5"

# 全国 消費者物価指数（前年同月比・JSON）
curl -s "https://tokei.2-38.com/v1/stats/cpi_yoy?limit=6"

# 東京都・大阪府・広島県の地域別最低賃金を比較 (Markdown)
curl -s "https://tokei.2-38.com/v1/compare?indicator=min_wage&regions=東京都,大阪府,広島県&format=md"

# 公式指標をキーワード検索 (Markdown)
curl -s "https://tokei.2-38.com/v1/indicators?q=国内総生産&limit=10&format=md"

# 全国 + 47都道府県コード一覧
curl -s "https://tokei.2-38.com/v1/regions"
```

---

## 開発・テスト

```bash
npm ci
npm run typecheck
npm test
npx wrangler deploy --dry-run
```

---

## Feedback / 要望・不具合報告

不具合報告や機能要望は、人間・AI エージェントのどちらからでも統一窓口へ送れます（個人情報や API キーなどの秘密情報は含めないでください）。

- 仕様・Web 案内: https://kan.2-38.com/feedback
- AI エージェント向けスキル: https://kan.2-38.com/SKILL.md
- 公開 MCP: `https://kan.2-38.com/mcp`（`get_feedback_challenge` → `submit_feedback`、`project: "kandotrun/tokei"`）

## 出典・クレジット

このサービスは、総務省統計局「[統計ダッシュボード](https://dashboard.e-stat.go.jp/)」の API 機能を使用していますが、サービスの内容は国によって保証されたものではありません。
