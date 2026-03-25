# Mine Search Terms

Automated search term mining workflow. Queries Google Ads via MCP, evaluates every search term using the search-term-methodology, and outputs a CSV with flagged terms and reasoning.

## When to use

- User says "mine search terms", "search term audit", "find negatives", "SQR", or "search query report"
- Regular weekly/bi-weekly search term hygiene
- After enabling broad match or Performance Max campaigns

## Workflow

### 1. Get account context

First, understand what we're working with:

```
Use the `list_campaigns` tool to get all enabled search campaigns with metrics for the last 30 days.
```

Ask the user which campaigns to analyze, or default to all enabled search campaigns.

### 2. Get the target CPA

Ask the user: "What's your target CPA for this account/campaign?" If they don't know, calculate it from the last 30 days: `total cost / total conversions`.

### 3. Pull search terms

Use the `search_terms_report` tool with these parameters:
- `date_range`: LAST_30_DAYS (or user-specified)
- `min_cost_micros`: 0 (we want everything, we'll filter ourselves)
- `limit`: 500 per campaign

### 4. Filter to unactioned terms

From the results, keep only terms where `status` is `NONE` — these haven't been added or excluded yet.

### 5. Evaluate each term

Apply the **search-term-methodology** skill to evaluate every unactioned term. For each term, determine:
- **Action**: `NEGATIVE` (should be excluded) or `OK` (leave as is) or `ADD` (should be added as a keyword)
- **Match type** (for negatives): `EXACT`, `PHRASE`, or `BROAD`
- **Level**: `campaign` or `ad_group`
- **Reasoning**: One-line explanation of why

### 6. Cross-reference with existing negatives

Use the `list_negative_keywords` tool to check what negatives already exist. Don't recommend duplicates.

### 7. Output CSV

Save results to a CSV file at `./search-term-audit-{date}.csv` with these columns:

```
campaign,ad_group,keyword,search_term,match_type,impressions,clicks,cost,conversions,ctr,conv_rate,cost_per_conv,action,neg_match_type,neg_level,reasoning
```

Include ALL evaluated terms (both flagged and OK) so the user has a complete audit trail.

### 8. Summary

After generating the CSV, provide a summary:

```
## Search Term Audit Summary

**Date range**: Last 30 days
**Campaigns analyzed**: {count}
**Total search terms reviewed**: {count}
**Terms flagged for negation**: {count}
**Estimated wasted spend on flagged terms**: ${amount}

### Top flagged terms by spend:
1. "{term}" — ${cost} spent, 0 conversions — {reason}
2. ...

### Breakdown by flag reason:
- Irrelevant intent: {count} terms, ${cost}
- Wasted spend (high cost, 0 conv): {count} terms, ${cost}
- Broad match drift: {count} terms, ${cost}
- ...

**Next step**: Review the CSV and confirm which negatives to add. Run `/add-negatives` when ready.
```

## Tips

- Run this weekly for active accounts
- After adding negatives, wait 7-14 days before the next audit to let data accumulate
- For new broad match keywords, run this within the first week to catch early drift
- Always let the user review the CSV before adding any negatives
