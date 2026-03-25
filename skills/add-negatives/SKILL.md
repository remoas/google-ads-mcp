# Add Negatives

Add negative keywords to Google Ads campaigns or ad groups based on search term audit results.

## When to use

- User says "add negatives", "apply negatives", "exclude these terms"
- After reviewing the output of `mine-search-terms`
- When the user confirms specific search terms should be negated

## Workflow

### 1. Get the input

The user will provide negatives in one of these ways:
- Reference a CSV from `mine-search-terms` — read the file and extract rows where `action` = `NEGATIVE`
- A list of terms in chat — parse them
- A specific search term they want to negate

### 2. Validate and preview

Before making any changes, show the user exactly what will happen:

```
## Negative Keywords to Add

| # | Keyword | Match Type | Level | Campaign/Ad Group |
|---|---------|------------|-------|-------------------|
| 1 | "iphone repair diy" | Phrase | Campaign | Brand Campaign |
| 2 | [free software download] | Exact | Campaign | Generic Campaign |
| ... | ... | ... | ... | ... |

**Total**: {count} negative keywords across {count} campaigns

Shall I proceed? (yes/no)
```

### 3. Check for conflicts

Before adding, verify that the proposed negatives won't block existing keywords:
- Use `list_keywords` to get all active keywords
- For each proposed negative, check if it would match any active keyword
- If there's a conflict, warn the user:

```
⚠️ CONFLICT: Adding "software" as a broad match negative would block your active keyword "project management software" in the PM Ad Group.

Recommendation: Use exact match [free software download] instead to avoid blocking good traffic.
```

### 4. Apply with explicit approval

Only after the user says "yes", "proceed", "go ahead", or similar:

Use the `add_negative_keywords` MCP tool with the confirmed operations.

### 5. Confirm results

After adding, report what was done:

```
## Negatives Added

✅ Added {count} negative keywords:
- "iphone repair diy" (phrase) → Brand Campaign
- [free software download] (exact) → Generic Campaign

Use `list_negative_keywords` to verify, or run `mine-search-terms` again in 7-14 days.
```

## Safety rules

- **NEVER add negatives without explicit user approval** — always preview first
- **ALWAYS check for keyword conflicts** before adding
- **Default to phrase match** unless the user specifies otherwise
- **Default to campaign level** unless the user specifies ad group level
- If adding more than 20 negatives at once, batch them and confirm each batch
