# Google Ads MCP for Claude Code

Manage Google Ads from Claude Code. Search term mining, negative keyword management, budget optimization, and full campaign management — all through natural language.

Inspired by [Austin's thread](https://x.com/helloitsaustin/status/2036553581625745511) about managing Google Ads with Claude at Anthropic. This is a free, open-source rebuild of that system.

## What it does

- **Search term mining** — Pull search term reports, evaluate every term against paid search best practices, output a CSV with flagged terms and reasoning
- **Negative keyword management** — Add negatives at campaign or ad group level with conflict checking
- **Budget optimization** — Analyze impression share data, find budget-capped campaigns, get recommendations
- **Campaign overview** — Quick account health check with period-over-period comparisons
- **Raw GAQL queries** — Run any Google Ads query for custom analysis

All mutations (adding negatives, changing budgets) require explicit approval.

## Quick start

### 1. Prerequisites

You need:
- A Google Ads account
- A [Google Ads developer token](https://developers.google.com/google-ads/api/docs/get-started/dev-token) (apply through your MCC account)
- OAuth2 credentials from [Google Cloud Console](https://console.cloud.google.com/apis/credentials) (create a "Desktop app" OAuth client)
- Node.js 18+

### 2. Install

```bash
git clone https://github.com/anthropics/google-ads-mcp.git
cd google-ads-mcp
npm install
```

### 3. Authenticate

```bash
npm run auth
```

This walks you through entering your credentials and runs the OAuth2 flow. Your config is saved to `~/.google-ads-mcp/config.json` (permissions set to 600).

### 4. Add to Claude Code

Add the MCP server to your Claude Code config (`~/.claude/settings.json` or project `.claude/settings.json`):

```json
{
  "mcpServers": {
    "google-ads": {
      "command": "node",
      "args": ["/path/to/google-ads-mcp/src/index.js"]
    }
  }
}
```

### 5. Install the skills

Copy the skills to your Claude Code skills directory:

```bash
cp -r skills/* ~/.claude/skills/
```

Or symlink them:

```bash
ln -s "$(pwd)/skills/mine-search-terms" ~/.claude/skills/mine-search-terms
ln -s "$(pwd)/skills/search-term-methodology" ~/.claude/skills/search-term-methodology
ln -s "$(pwd)/skills/add-negatives" ~/.claude/skills/add-negatives
ln -s "$(pwd)/skills/budget-optimizer" ~/.claude/skills/budget-optimizer
ln -s "$(pwd)/skills/campaign-overview" ~/.claude/skills/campaign-overview
```

### 6. Use it

```
> How are my campaigns doing?
> Mine search terms for Brand Campaign
> Show me impression share trends for the last 2 weeks
> Add these as negatives: "free download", "tutorial", "how to"
> Increase the budget for Brand Campaign to $150/day
```

## MCP Tools

| Tool | Description | Mutates? |
|------|-------------|----------|
| `query` | Run any GAQL query | No |
| `list_campaigns` | List campaigns with metrics | No |
| `search_terms_report` | Search terms with performance data | No |
| `list_keywords` | Keywords with quality scores | No |
| `list_negative_keywords` | Existing negatives | No |
| `impression_share_report` | Daily IS and budget data | No |
| `account_overview` | Account-level summary | No |
| `add_negative_keywords` | Add negative keywords | **Yes** |
| `update_budget` | Change campaign budgets | **Yes** |

## Skills

| Skill | What it does |
|-------|-------------|
| `/mine-search-terms` | Full search term audit → CSV with flagged terms |
| `/search-term-methodology` | Evaluation framework for search terms (used by mine-search-terms) |
| `/add-negatives` | Review + apply negatives with conflict checking |
| `/budget-optimizer` | Impression share analysis + budget recommendations |
| `/campaign-overview` | Quick account health dashboard |

## How it works

```
┌─────────────┐     ┌──────────────┐     ┌────────────────┐
│ Claude Code  │────▶│  MCP Server  │────▶│ Google Ads API │
│  + Skills    │◀────│ (this repo)  │◀────│                │
└─────────────┘     └──────────────┘     └────────────────┘
```

1. You tell Claude what you want in natural language
2. Claude reads the relevant skill for the workflow
3. The skill instructs Claude which MCP tools to call and how to analyze the results
4. MCP tools translate to Google Ads API calls via GAQL
5. Claude evaluates the data, generates reports, and asks for approval before any mutations

## Getting a Developer Token

1. Sign in to your [Google Ads MCC account](https://ads.google.com)
2. Go to **Tools & Settings** → **API Center**
3. Apply for a developer token
4. For testing, a test account developer token works immediately
5. For production, you'll need to complete the [API access application](https://developers.google.com/google-ads/api/docs/get-started/dev-token#apply)

## OAuth2 Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project (or use an existing one)
3. Enable the **Google Ads API**
4. Go to **APIs & Services** → **Credentials**
5. Create an **OAuth 2.0 Client ID** (type: Desktop app)
6. Download or copy the client ID and client secret
7. Run `npm run auth` and paste them in

## Security

- Credentials are stored in `~/.google-ads-mcp/config.json` with 600 permissions
- The refresh token is stored locally — never commit this file
- All mutating operations require explicit user approval in Claude Code
- The MCP server has no network access except to the Google Ads API

## License

MIT
