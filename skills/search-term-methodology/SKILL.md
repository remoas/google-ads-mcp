# Search Term Methodology

Evaluation framework for Google Ads search terms. Use this skill when analyzing search terms to determine which should be added as negatives.

## When to use

- Evaluating search term reports for negative keyword opportunities
- Auditing search term quality
- When the `mine-search-terms` skill references this methodology

## Evaluation Process

### Step 1: Pull the search terms report

Use the `search_terms_report` MCP tool to get search terms. Sort by cost descending to prioritize heavy hitters — these are where wasted spend lives.

### Step 2: Filter to unactioned terms

Focus on search terms where `status` is `NONE` (not yet added or excluded). These are the terms Google matched but nobody has reviewed yet. Ignore terms with status `ADDED` or `EXCLUDED`.

### Step 3: Evaluate each term

For each search term, cross-reference it against its triggering keyword and apply these checks:

#### Flag as NEGATIVE if:

1. **Irrelevant intent** — The search term has no reasonable connection to what you're selling. Ask: "Would someone searching this actually want our product/service?"

2. **Wrong funnel stage** — Informational queries (e.g., "what is", "how to", "tutorial") when you're targeting bottom-funnel purchase intent. Exception: if the campaign explicitly targets top-of-funnel.

3. **Competitor name** — Contains a competitor brand name (unless you're intentionally running competitor campaigns).

4. **High spend, zero conversions** — Has spent more than 2x your target CPA with zero conversions. The threshold: if `cost > (target_cpa * 2)` and `conversions == 0`, flag it.

5. **Terrible CTR** — CTR is below 1% with significant impressions (100+). This suggests the ad isn't relevant to what people are searching.

6. **Wrong geography/language** — Contains location names or language that doesn't match target market.

7. **Job seekers / careers** — Contains "jobs", "careers", "hiring", "salary" (unless you're a recruiting company).

8. **Free / cheap seekers** — Contains "free", "cheap", "discount", "coupon" when your product is premium-priced.

9. **Broad match gone wild** — The search term is semantically distant from the triggering keyword. If you have to squint to see the connection, it's too broad.

### Step 4: Choose the right match type for negatives

- **Exact match negative** `[keyword]`: Only block this exact query. Use when the specific term is bad but related terms might be fine.
- **Phrase match negative** `"keyword"`: Block any query containing this phrase. Use when an entire phrase category is irrelevant.
- **Broad match negative** `keyword`: Block any query containing all these words in any order. Use sparingly — can accidentally block good traffic.

**Default to phrase match** unless you have a specific reason to use exact or broad.

### Step 5: Determine the right level

- **Campaign level**: When the term is irrelevant to the entire campaign's product/service.
- **Ad group level**: When the term is irrelevant to this ad group but might be relevant to another ad group in the same campaign.

**Default to campaign level** unless the term could match another ad group.

## Reasoning column

For every flagged term, write a one-line reason explaining WHY it was flagged. This is critical for auditability. Examples:
- "Irrelevant: 'how to fix iphone screen' is DIY intent, not repair service intent"
- "Wasted spend: $45 spent, 0 conversions, 3x target CPA"
- "Competitor: contains brand name 'CompetitorX'"
- "Broad match drift: 'best restaurants near me' triggered by keyword 'best software'"

## Performance thresholds

These are starting points — adjust based on account performance:

| Metric | Flag threshold | Notes |
|--------|---------------|-------|
| Cost, 0 conversions | > 2x target CPA | Heavy hitter with no return |
| CTR | < 1% | With 100+ impressions |
| Conversion rate | < 50% of ad group avg | Significantly underperforming |
| Cost per conversion | > 2x ad group avg | Too expensive relative to peers |
