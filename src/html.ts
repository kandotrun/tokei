export function renderHomeHtml(): string {
  const aiPrompt = `日本の公的統計（人口・CPI・GDP・失業率・最低賃金・出生数など約5,800指標）を調べられる読み取り専用MCPサーバー「tokei」を接続してください。

- MCP Endpoint (Streamable HTTP, 認証不要): https://tokei.2-38.com/mcp
- Skill (SEP-2640 / Agent Skill): https://tokei.2-38.com/skill.md
- CLI での Skill 導入: npx skills add kandotrun/tokei

接続後、動作確認として東京都・大阪府・広島県の地域別最低賃金を比較して表示してください。`;

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>tokei.2-38.com — 総務省 統計ダッシュボード API &amp; SEP-2640 MCP</title>
  <meta name="description" content="総務省統計局「統計ダッシュボード API」を AI 向けコンパクト Markdown / JSON と SEP-2640 対応 Read-Only MCP で配信する Cloudflare Workers API" />
  <style>
    :root {
      color-scheme: light dark;
      --bg: #ffffff;
      --fg: #111827;
      --muted: #4b5563;
      --card: #f9fafb;
      --border: #e5e7eb;
      --code-bg: #f3f4f6;
      --accent: #2563eb;
      --badge-bg: #dbeafe;
      --badge-fg: #1e40af;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b0f19;
        --fg: #f3f4f6;
        --muted: #9ca3af;
        --card: #111827;
        --border: #1f2937;
        --code-bg: #161e2e;
        --accent: #60a5fa;
        --badge-bg: #1e3a8a;
        --badge-fg: #bfdbfe;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.65;
    }
    main {
      max-width: 860px;
      margin: 0 auto;
      padding: 2.5rem 1.25rem 4rem;
    }
    header { margin-bottom: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 1.5rem; }
    h1 { margin: 0 0 0.5rem; font-size: 2rem; letter-spacing: -0.02em; }
    h2 { margin-top: 2.25rem; font-size: 1.25rem; border-bottom: 1px solid var(--border); padding-bottom: 0.35rem; }
    h3 { margin-top: 1.25rem; font-size: 1rem; }
    p { margin: 0.6rem 0; }
    .lead { color: var(--muted); font-size: 1.02rem; }
    .badges { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.9rem; }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      background: var(--badge-bg);
      color: var(--badge-fg);
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1rem 1.15rem;
      margin: 0.9rem 0;
    }
    pre {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.85rem 1rem;
      overflow-x: auto;
      font-size: 0.87rem;
      line-height: 1.5;
      margin: 0.5rem 0;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.88em;
    }
    p code, li code, td code {
      background: var(--code-bg);
      padding: 0.12rem 0.35rem;
      border-radius: 4px;
    }
    table { width: 100%; border-collapse: collapse; margin: 0.75rem 0; font-size: 0.92rem; }
    th, td { border: 1px solid var(--border); padding: 0.5rem 0.65rem; text-align: left; }
    th { background: var(--card); }
    .copy-row { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    button.copy-btn {
      cursor: pointer;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--fg);
      border-radius: 6px;
      padding: 0.3rem 0.7rem;
      font-size: 0.8rem;
      font-weight: 600;
    }
    button.copy-btn:hover { border-color: var(--accent); color: var(--accent); }
    footer {
      margin-top: 3rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--border);
      color: var(--muted);
      font-size: 0.88rem;
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>tokei.2-38.com</h1>
      <p class="lead">総務省統計局「統計ダッシュボード API」（人口・物価・GDP・雇用・最低賃金など約5,800指標）を、AI 向けコンパクト Markdown / JSON および <strong>SEP-2640 対応 Read-Only MCP</strong> で配信する無料 API です。</p>
      <div class="badges">
        <span class="badge">認証不要 / Auth: None</span>
        <span class="badge">Read-Only Streamable HTTP MCP</span>
        <span class="badge">SEP-2640 Skills over MCP</span>
        <span class="badge">47都道府県 + 全国</span>
      </div>
    </header>

    <section>
      <h2>MCP クライアント接続コマンド</h2>
      <p>エンドポイント: <code>https://tokei.2-38.com/mcp</code>（<a href="/.well-known/mcp.json">/.well-known/mcp.json</a>）</p>

      <h3>Claude Code</h3>
      <pre><code>claude mcp add --transport http tokei https://tokei.2-38.com/mcp</code></pre>

      <h3>Codex CLI</h3>
      <pre><code>codex mcp add tokei --url https://tokei.2-38.com/mcp</code></pre>

      <h3>Gemini CLI</h3>
      <pre><code>gemini mcp add --transport http tokei https://tokei.2-38.com/mcp</code></pre>

      <h3>Orca / 汎用 Streamable HTTP JSON 設定</h3>
      <pre><code>{
  "mcpServers": {
    "tokei": {
      "type": "http",
      "url": "https://tokei.2-38.com/mcp"
    }
  }
}</code></pre>
    </section>

    <section>
      <h2>Skills over MCP (SEP-2640) &amp; Agent Skills</h2>
      <div class="card">
        <p>本サーバーは公式 <strong>SEP-2640 (<code>io.modelcontextprotocol/skills</code>)</strong> に準拠しています。<code>skills/list</code>・<code>skills/get</code>・<code>resources/read</code>（<code>skill://tokei-mcp/SKILL.md</code>）に加え、HTTP でも直接取得できます。</p>
        <ul>
          <li>Skill Markdown: <a href="/skill.md"><code>GET https://tokei.2-38.com/skill.md</code></a></li>
          <li>CLI インストール: <code>npx skills add kandotrun/tokei</code></li>
          <li>MCP Discovery: <a href="/.well-known/mcp.json"><code>GET https://tokei.2-38.com/.well-known/mcp.json</code></a></li>
        </ul>
      </div>
    </section>

    <section>
      <div class="copy-row">
        <h2 style="border:none; margin:0;">AIエージェントにそのまま貼る導入プロンプト</h2>
        <button class="copy-btn" type="button" onclick="copyPrompt(this)">コピー</button>
      </div>
      <hr style="border:none; border-top:1px solid var(--border); margin:0.4rem 0 0.8rem;" />
      <pre id="ai-prompt"><code>${aiPrompt.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>
    </section>

    <section>
      <h2>MCP ツール一覧 (全4ツール・Read-Only)</h2>
      <table>
        <thead>
          <tr><th>ツール名</th><th>引数</th><th>概要</th></tr>
        </thead>
        <tbody>
          <tr><td><code>get_stat</code></td><td><code>indicator</code>, <code>region?</code>, <code>limit?</code></td><td>プリセット slug・日本語名・19桁コードから最新時系列を取得</td></tr>
          <tr><td><code>compare_regions</code></td><td><code>indicator</code>, <code>regions</code></td><td>2〜10地域の最新値を一括取得し降順ランキング表で比較</td></tr>
          <tr><td><code>search_indicators</code></td><td><code>query</code>, <code>limit?</code></td><td>約5,800公式指標を日本語/英語キーワードで検索</td></tr>
          <tr><td><code>list_presets</code></td><td><code>category?</code></td><td>主要統計プリセット（人口・物価・雇用・賃金・出生・GDP）一覧</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h2>REST API ＆ curl 例</h2>
      <p>すべての主要エンドポイントは JSON に加え、<code>?format=md</code> / <code>.md</code> / <code>Accept: text/markdown</code> でトークン効率の高い Markdown を返します。</p>
      <pre><code># プリセット一覧 (Markdown)
curl -s "https://tokei.2-38.com/v1/presets?format=md"

# 広島県の総人口（最新5年分・Markdown）
curl -s "https://tokei.2-38.com/v1/stats/population.md?region=広島県&amp;limit=5"

# 消費者物価指数（前年同月比・JSON）
curl -s "https://tokei.2-38.com/v1/stats/cpi_yoy?limit=6"

# 東京都・大阪府・広島県の地域別最低賃金を比較
curl -s "https://tokei.2-38.com/v1/compare?indicator=min_wage&amp;regions=東京都,大阪府,広島県&amp;format=md"

# 公式指標をキーワード検索
curl -s "https://tokei.2-38.com/v1/indicators?q=国内総生産&amp;limit=10&amp;format=md"

# 全国 + 47都道府県コード一覧
curl -s "https://tokei.2-38.com/v1/regions"</code></pre>
    </section>

    <footer>
      <p>出典: このサービスは総務省統計局「<a href="https://dashboard.e-stat.go.jp/" target="_blank" rel="noopener noreferrer">統計ダッシュボード</a>」の API 機能を使用していますが、サービスの内容は国によって保証されたものではありません。</p>
      <p>Source: <a href="https://github.com/kandotrun/tokei" target="_blank" rel="noopener noreferrer">github.com/kandotrun/tokei</a> / <a href="/health">/health</a> / <a href="/skill.md">/skill.md</a></p>
        <p>Feedback / 要望・不具合報告: <a href="https://kan.2-38.com/feedback" target="_blank" rel="noopener noreferrer">kan.2-38.com/feedback</a>（AI エージェントは <a href="https://kan.2-38.com/SKILL.md" target="_blank" rel="noopener noreferrer">SKILL.md</a> / <code>https://kan.2-38.com/mcp</code>）</p>
  </footer>
  </main>
  <script>
    function copyPrompt(btn) {
      const text = document.getElementById("ai-prompt").innerText;
      navigator.clipboard.writeText(text).then(() => {
        const orig = btn.textContent;
        btn.textContent = "コピーしました";
        setTimeout(() => { btn.textContent = orig; }, 1800);
      });
    }
  </script>
</body>
</html>
`;
}
