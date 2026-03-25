# Budget Optimizer

Analyze impression share data and recommend budget adjustments for Google Ads campaigns.

## When to use

- User says "check budgets", "impression share", "budget recommendation", "am I losing impression share"
- Weekly budget reviews
- When campaigns are limited by budget

## Workflow

### 1. Pull impression share data

Use the `impression_share_report` MCP tool to get daily IS data for the last 30 days (or user-specified range).

### 2. Analyze the data

For each campaign, calculate:

- **Average search impression share** over the period
- **Average lost IS (budget)** — this is the opportunity you're missing due to budget
- **Average lost IS (rank)** — this is what you're missing due to ad rank (bid/quality)
- **Daily spend vs. daily budget** — how often is the campaign hitting its cap?
- **Spend trend** — is spend increasing, decreasing, or flat?
- **Days budget-capped** — count of days where `lost_is_budget > 5%`

### 3. Categorize campaigns

Put each campaign into one of these buckets:

| Category | Criteria | Recommendation |
|----------|----------|----------------|
| **Budget-capped & performing** | Lost IS (budget) > 10%, CPA at or below target | Increase budget — you're leaving conversions on the table |
| **Budget-capped & underperforming** | Lost IS (budget) > 10%, CPA above target | Fix efficiency first (negatives, bids), then consider budget |
| **Uncapped & performing** | Lost IS (budget) < 5%, CPA at or below target | Budget is fine — focus on expansion (new keywords, audiences) |
| **Uncapped & underperforming** | Lost IS (budget) < 5%, CPA above target | Reduce budget or pause — spending freely but not converting |

### 4. Calculate recommended budgets

For budget-capped campaigns that are performing well:

```
recommended_budget = current_budget / (1 - lost_is_budget_pct)
```

Example: If daily budget is $100 and you're losing 20% IS to budget:
- Recommended: $100 / (1 - 0.20) = $125/day
- This should capture most of the lost impression share

Cap the recommendation at 2x current budget to avoid runaway spend. Suggest incremental increases (e.g., +25% at a time).

### 5. Present recommendations

```
## Budget Analysis — {date_range}

### Campaign: {name}
- Current daily budget: ${budget}
- Avg daily spend: ${spend}
- Search impression share: {is}%
- Lost IS (budget): {lost_budget}%
- Lost IS (rank): {lost_rank}%
- Days budget-capped: {days}/{total_days}
- CPA: ${cpa} (target: ${target_cpa})

**Status**: Budget-capped & performing well
**Recommendation**: Increase budget from ${current} → ${recommended}/day
**Expected impact**: ~{additional_clicks} additional clicks/day, ~{additional_conv} additional conversions/day

---

### Summary

| Campaign | Current Budget | Recommended | Change | Expected Impact |
|----------|---------------|-------------|--------|-----------------|
| ... | ... | ... | ... | ... |

**Total budget change**: +${total_change}/day (+${total_change_monthly}/month)

Shall I apply these budget changes?
```

### 6. Apply changes (with approval)

Only after the user confirms, use `update_budget` MCP tool for each campaign.

## Tips

- Run this weekly, ideally Monday morning to set budgets for the week
- Pair with `mine-search-terms` — fix negatives before increasing budgets
- Watch for seasonal patterns — don't increase budgets based on a holiday spike unless you want to maintain that level
- For new campaigns, wait at least 2 weeks of data before making budget recommendations
