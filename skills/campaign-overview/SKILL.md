# Campaign Overview

Quick account health check and campaign performance overview.

## When to use

- User says "how are my campaigns", "account overview", "performance check", "what's happening in the account"
- Start of any Google Ads management session
- Daily/weekly check-ins

## Workflow

### 1. Get account overview

Use the `account_overview` MCP tool for the last 30 days.

### 2. Get campaign details

Use the `list_campaigns` tool for ENABLED campaigns, last 30 days.

### 3. Compare to prior period

Run the same queries for the prior 30 days (`LAST_30_DAYS` vs a custom date range for the 30 days before that, or use `LAST_MONTH` vs the month before) to show trends.

### 4. Present the dashboard

```
## Google Ads Overview — Last 30 Days

### Account: {name} ({id})

| Metric | This Period | Prior Period | Change |
|--------|------------|--------------|--------|
| Spend | ${spend} | ${prev_spend} | {pct}% |
| Clicks | {clicks} | {prev_clicks} | {pct}% |
| Impressions | {impr} | {prev_impr} | {pct}% |
| Conversions | {conv} | {prev_conv} | {pct}% |
| CPA | ${cpa} | ${prev_cpa} | {pct}% |
| CTR | {ctr}% | {prev_ctr}% | {pct}% |
| Conv. value | ${value} | ${prev_value} | {pct}% |
| ROAS | {roas}x | {prev_roas}x | {pct}% |

### Campaign Performance

| Campaign | Spend | Conv | CPA | CTR | IS% | Status |
|----------|-------|------|-----|-----|-----|--------|
| ... | ... | ... | ... | ... | ... | ... |

### Alerts
- ⚠️ {campaign} — Lost IS (budget) at {pct}%, consider budget increase
- ⚠️ {campaign} — CPA increased {pct}% vs prior period
- ✅ {campaign} — Strong performance, CPA down {pct}%

### Suggested next steps
1. Run `/mine-search-terms` for campaigns with rising CPA
2. Run `/budget-optimizer` for budget-capped campaigns
3. Review {specific campaign} — performance declining
```
