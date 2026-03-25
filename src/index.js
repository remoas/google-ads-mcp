#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { GoogleAdsApi } from "google-ads-api";
import fs from "fs";
import path from "path";
import os from "os";

// --- Config ---

const CONFIG_PATH =
  process.env.GOOGLE_ADS_MCP_CONFIG ||
  path.join(os.homedir(), ".google-ads-mcp", "config.json");

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(
      `Config not found at ${CONFIG_PATH}. Run "npm run auth" first to set up credentials.`
    );
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

function saveConfig(config) {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

// --- Google Ads Client ---

let client = null;
let customer = null;

function getClient() {
  if (client) return { client, customer };

  const config = loadConfig();

  client = new GoogleAdsApi({
    client_id: config.client_id,
    client_secret: config.client_secret,
    developer_token: config.developer_token,
  });

  customer = client.Customer({
    customer_id: config.customer_id,
    refresh_token: config.refresh_token,
    login_customer_id: config.login_customer_id || config.customer_id,
  });

  return { client, customer };
}

// --- MCP Server ---

const server = new McpServer({
  name: "google-ads",
  version: "1.0.0",
});

// Tool: Run arbitrary GAQL query
server.tool(
  "query",
  "Run a Google Ads Query Language (GAQL) query. Returns rows as JSON. Use this for any ad data — campaigns, ad groups, keywords, search terms, metrics, etc.",
  {
    gaql: z.string().describe("The GAQL query to execute"),
    customer_id: z
      .string()
      .optional()
      .describe("Override customer ID (optional)"),
  },
  async ({ gaql, customer_id }) => {
    try {
      const { customer: cust, client: cli } = getClient();
      const target = customer_id
        ? cli.Customer({
            customer_id,
            refresh_token: loadConfig().refresh_token,
            login_customer_id: loadConfig().login_customer_id || customer_id,
          })
        : cust;

      const rows = await target.query(gaql);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(rows, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: List campaigns
server.tool(
  "list_campaigns",
  "List all campaigns with key metrics. Returns campaign name, ID, status, budget, and performance metrics.",
  {
    status: z
      .enum(["ENABLED", "PAUSED", "REMOVED", "ALL"])
      .optional()
      .default("ENABLED")
      .describe("Filter by campaign status"),
    date_range: z
      .string()
      .optional()
      .default("LAST_30_DAYS")
      .describe(
        "Date range for metrics: LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, etc."
      ),
  },
  async ({ status, date_range }) => {
    try {
      const { customer: cust } = getClient();
      const statusFilter =
        status === "ALL" ? "" : `AND campaign.status = '${status}'`;
      const rows = await cust.query(`
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          campaign.advertising_channel_type,
          campaign_budget.amount_micros,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions,
          metrics.conversions_value,
          metrics.ctr,
          metrics.average_cpc,
          metrics.search_impression_share
        FROM campaign
        WHERE campaign.advertising_channel_type = 'SEARCH'
          ${statusFilter}
          AND segments.date DURING ${date_range}
        ORDER BY metrics.cost_micros DESC
      `);

      const campaigns = rows.map((r) => ({
        id: r.campaign?.id,
        name: r.campaign?.name,
        status: r.campaign?.status,
        type: r.campaign?.advertising_channel_type,
        daily_budget: r.campaign_budget?.amount_micros
          ? (Number(r.campaign_budget.amount_micros) / 1_000_000).toFixed(2)
          : null,
        impressions: r.metrics?.impressions,
        clicks: r.metrics?.clicks,
        cost: r.metrics?.cost_micros
          ? (Number(r.metrics.cost_micros) / 1_000_000).toFixed(2)
          : null,
        conversions: r.metrics?.conversions,
        conversion_value: r.metrics?.conversions_value,
        ctr: r.metrics?.ctr,
        avg_cpc: r.metrics?.average_cpc,
        search_impression_share: r.metrics?.search_impression_share,
      }));

      return {
        content: [{ type: "text", text: JSON.stringify(campaigns, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Get search terms report
server.tool(
  "search_terms_report",
  "Get the search terms report with performance metrics. Essential for finding wasted spend and negative keyword opportunities.",
  {
    campaign_id: z
      .string()
      .optional()
      .describe("Filter to a specific campaign ID"),
    date_range: z
      .string()
      .optional()
      .default("LAST_30_DAYS")
      .describe("Date range for metrics"),
    min_impressions: z
      .number()
      .optional()
      .default(0)
      .describe("Minimum impressions threshold"),
    min_cost_micros: z
      .number()
      .optional()
      .default(0)
      .describe("Minimum cost in micros (1_000_000 = $1)"),
    limit: z
      .number()
      .optional()
      .default(500)
      .describe("Max rows to return"),
  },
  async ({ campaign_id, date_range, min_impressions, min_cost_micros, limit }) => {
    try {
      const { customer: cust } = getClient();
      const campaignFilter = campaign_id
        ? `AND campaign.id = ${campaign_id}`
        : "";
      const rows = await cust.query(`
        SELECT
          campaign.id,
          campaign.name,
          ad_group.id,
          ad_group.name,
          search_term_view.search_term,
          search_term_view.status,
          segments.keyword.info.text,
          segments.keyword.info.match_type,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions,
          metrics.conversions_value,
          metrics.ctr,
          metrics.average_cpc
        FROM search_term_view
        WHERE segments.date DURING ${date_range}
          ${campaignFilter}
          AND metrics.impressions >= ${min_impressions}
          AND metrics.cost_micros >= ${min_cost_micros}
        ORDER BY metrics.cost_micros DESC
        LIMIT ${limit}
      `);

      const terms = rows.map((r) => ({
        campaign: r.campaign?.name,
        campaign_id: r.campaign?.id,
        ad_group: r.ad_group?.name,
        ad_group_id: r.ad_group?.id,
        search_term: r.search_term_view?.search_term,
        status: r.search_term_view?.status,
        keyword: r.segments?.keyword?.info?.text,
        match_type: r.segments?.keyword?.info?.match_type,
        impressions: r.metrics?.impressions,
        clicks: r.metrics?.clicks,
        cost: r.metrics?.cost_micros
          ? (Number(r.metrics.cost_micros) / 1_000_000).toFixed(2)
          : null,
        conversions: r.metrics?.conversions,
        conversion_value: r.metrics?.conversions_value,
        ctr: r.metrics?.ctr,
        avg_cpc: r.metrics?.average_cpc,
      }));

      return {
        content: [{ type: "text", text: JSON.stringify(terms, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Get keywords
server.tool(
  "list_keywords",
  "List keywords with performance metrics for a campaign or all campaigns.",
  {
    campaign_id: z.string().optional().describe("Filter to a specific campaign"),
    ad_group_id: z.string().optional().describe("Filter to a specific ad group"),
    date_range: z
      .string()
      .optional()
      .default("LAST_30_DAYS")
      .describe("Date range for metrics"),
  },
  async ({ campaign_id, ad_group_id, date_range }) => {
    try {
      const { customer: cust } = getClient();
      const filters = [];
      if (campaign_id) filters.push(`campaign.id = ${campaign_id}`);
      if (ad_group_id) filters.push(`ad_group.id = ${ad_group_id}`);
      const where =
        filters.length > 0 ? `AND ${filters.join(" AND ")}` : "";

      const rows = await cust.query(`
        SELECT
          campaign.name,
          ad_group.name,
          ad_group_criterion.keyword.text,
          ad_group_criterion.keyword.match_type,
          ad_group_criterion.status,
          ad_group_criterion.quality_info.quality_score,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions,
          metrics.ctr,
          metrics.average_cpc
        FROM keyword_view
        WHERE segments.date DURING ${date_range}
          ${where}
        ORDER BY metrics.cost_micros DESC
        LIMIT 500
      `);

      const keywords = rows.map((r) => ({
        campaign: r.campaign?.name,
        ad_group: r.ad_group?.name,
        keyword: r.ad_group_criterion?.keyword?.text,
        match_type: r.ad_group_criterion?.keyword?.match_type,
        status: r.ad_group_criterion?.status,
        quality_score: r.ad_group_criterion?.quality_info?.quality_score,
        impressions: r.metrics?.impressions,
        clicks: r.metrics?.clicks,
        cost: r.metrics?.cost_micros
          ? (Number(r.metrics.cost_micros) / 1_000_000).toFixed(2)
          : null,
        conversions: r.metrics?.conversions,
        ctr: r.metrics?.ctr,
        avg_cpc: r.metrics?.average_cpc,
      }));

      return {
        content: [{ type: "text", text: JSON.stringify(keywords, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Add negative keywords
server.tool(
  "add_negative_keywords",
  "Add negative keywords to a campaign or ad group. MUTATES the account — always confirm with the user first.",
  {
    operations: z
      .array(
        z.object({
          keyword: z.string().describe("The negative keyword text"),
          match_type: z
            .enum(["EXACT", "PHRASE", "BROAD"])
            .describe("Negative keyword match type"),
          campaign_id: z.string().describe("Campaign ID to add the negative to"),
          ad_group_id: z
            .string()
            .optional()
            .describe(
              "Ad group ID (if omitted, adds at campaign level)"
            ),
        })
      )
      .describe("Array of negative keywords to add"),
  },
  async ({ operations }) => {
    try {
      const { customer: cust } = getClient();
      const results = [];

      for (const op of operations) {
        if (op.ad_group_id) {
          // Ad group level negative
          const result = await cust.adGroupCriterion.create([
            {
              ad_group: `customers/${cust.credentials.customer_id}/adGroups/${op.ad_group_id}`,
              negative: true,
              keyword: {
                text: op.keyword,
                match_type: op.match_type,
              },
            },
          ]);
          results.push({
            keyword: op.keyword,
            match_type: op.match_type,
            level: "ad_group",
            ad_group_id: op.ad_group_id,
            result: "success",
          });
        } else {
          // Campaign level negative
          const result = await cust.campaignCriterion.create([
            {
              campaign: `customers/${cust.credentials.customer_id}/campaigns/${op.campaign_id}`,
              negative: true,
              keyword: {
                text: op.keyword,
                match_type: op.match_type,
              },
            },
          ]);
          results.push({
            keyword: op.keyword,
            match_type: op.match_type,
            level: "campaign",
            campaign_id: op.campaign_id,
            result: "success",
          });
        }
      }

      return {
        content: [
          {
            type: "text",
            text: `Added ${results.length} negative keyword(s):\n${JSON.stringify(results, null, 2)}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Get negative keywords
server.tool(
  "list_negative_keywords",
  "List existing negative keywords at campaign or ad group level.",
  {
    campaign_id: z.string().optional().describe("Filter to a specific campaign"),
    level: z
      .enum(["campaign", "ad_group", "both"])
      .optional()
      .default("both")
      .describe("Level of negatives to return"),
  },
  async ({ campaign_id, level }) => {
    try {
      const { customer: cust } = getClient();
      const results = [];

      if (level === "campaign" || level === "both") {
        const campaignFilter = campaign_id
          ? `AND campaign.id = ${campaign_id}`
          : "";
        const rows = await cust.query(`
          SELECT
            campaign.name,
            campaign.id,
            campaign_criterion.keyword.text,
            campaign_criterion.keyword.match_type,
            campaign_criterion.negative
          FROM campaign_criterion
          WHERE campaign_criterion.type = 'KEYWORD'
            AND campaign_criterion.negative = TRUE
            ${campaignFilter}
        `);
        rows.forEach((r) =>
          results.push({
            level: "campaign",
            campaign: r.campaign?.name,
            campaign_id: r.campaign?.id,
            keyword: r.campaign_criterion?.keyword?.text,
            match_type: r.campaign_criterion?.keyword?.match_type,
          })
        );
      }

      if (level === "ad_group" || level === "both") {
        const campaignFilter = campaign_id
          ? `AND campaign.id = ${campaign_id}`
          : "";
        const rows = await cust.query(`
          SELECT
            campaign.name,
            ad_group.name,
            ad_group.id,
            ad_group_criterion.keyword.text,
            ad_group_criterion.keyword.match_type,
            ad_group_criterion.negative
          FROM ad_group_criterion
          WHERE ad_group_criterion.type = 'KEYWORD'
            AND ad_group_criterion.negative = TRUE
            ${campaignFilter}
        `);
        rows.forEach((r) =>
          results.push({
            level: "ad_group",
            campaign: r.campaign?.name,
            ad_group: r.ad_group?.name,
            ad_group_id: r.ad_group?.id,
            keyword: r.ad_group_criterion?.keyword?.text,
            match_type: r.ad_group_criterion?.keyword?.match_type,
          })
        );
      }

      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Impression share & budget data
server.tool(
  "impression_share_report",
  "Get daily impression share, lost IS (budget), lost IS (rank), and budget data for campaigns. Useful for budget optimization.",
  {
    campaign_id: z.string().optional().describe("Filter to a specific campaign"),
    date_range: z
      .string()
      .optional()
      .default("LAST_30_DAYS")
      .describe("Date range"),
  },
  async ({ campaign_id, date_range }) => {
    try {
      const { customer: cust } = getClient();
      const campaignFilter = campaign_id
        ? `AND campaign.id = ${campaign_id}`
        : "";

      const rows = await cust.query(`
        SELECT
          segments.date,
          campaign.name,
          campaign.id,
          campaign_budget.amount_micros,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.search_impression_share,
          metrics.search_budget_lost_impression_share,
          metrics.search_rank_lost_impression_share,
          metrics.search_exact_match_impression_share
        FROM campaign
        WHERE campaign.advertising_channel_type = 'SEARCH'
          AND campaign.status = 'ENABLED'
          ${campaignFilter}
          AND segments.date DURING ${date_range}
        ORDER BY segments.date DESC
      `);

      const data = rows.map((r) => ({
        date: r.segments?.date,
        campaign: r.campaign?.name,
        campaign_id: r.campaign?.id,
        daily_budget: r.campaign_budget?.amount_micros
          ? (Number(r.campaign_budget.amount_micros) / 1_000_000).toFixed(2)
          : null,
        impressions: r.metrics?.impressions,
        clicks: r.metrics?.clicks,
        cost: r.metrics?.cost_micros
          ? (Number(r.metrics.cost_micros) / 1_000_000).toFixed(2)
          : null,
        search_impression_share: r.metrics?.search_impression_share,
        lost_is_budget: r.metrics?.search_budget_lost_impression_share,
        lost_is_rank: r.metrics?.search_rank_lost_impression_share,
        exact_match_is: r.metrics?.search_exact_match_impression_share,
      }));

      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Update campaign budget
server.tool(
  "update_budget",
  "Update a campaign's daily budget. MUTATES the account — always confirm with the user first.",
  {
    campaign_id: z.string().describe("Campaign ID"),
    new_daily_budget: z
      .number()
      .describe("New daily budget in dollars (e.g. 50.00)"),
  },
  async ({ campaign_id, new_daily_budget }) => {
    try {
      const { customer: cust } = getClient();
      const config = loadConfig();

      // First get the budget resource name
      const rows = await cust.query(`
        SELECT campaign.id, campaign.name, campaign_budget.resource_name, campaign_budget.amount_micros
        FROM campaign
        WHERE campaign.id = ${campaign_id}
      `);

      if (rows.length === 0) {
        return {
          content: [
            { type: "text", text: `No campaign found with ID ${campaign_id}` },
          ],
          isError: true,
        };
      }

      const budgetResourceName = rows[0].campaign_budget?.resource_name;
      const oldBudget = rows[0].campaign_budget?.amount_micros
        ? (Number(rows[0].campaign_budget.amount_micros) / 1_000_000).toFixed(2)
        : "unknown";
      const newBudgetMicros = Math.round(new_daily_budget * 1_000_000);

      await cust.campaignBudget.update([
        {
          resource_name: budgetResourceName,
          amount_micros: newBudgetMicros,
        },
      ]);

      return {
        content: [
          {
            type: "text",
            text: `Updated budget for "${rows[0].campaign?.name}" (ID: ${campaign_id}):\n  Old: $${oldBudget}/day\n  New: $${new_daily_budget.toFixed(2)}/day`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// Tool: Account overview
server.tool(
  "account_overview",
  "Get a high-level account overview with total spend, conversions, and top campaigns.",
  {
    date_range: z
      .string()
      .optional()
      .default("LAST_30_DAYS")
      .describe("Date range"),
  },
  async ({ date_range }) => {
    try {
      const { customer: cust } = getClient();

      const rows = await cust.query(`
        SELECT
          customer.descriptive_name,
          customer.id,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions,
          metrics.conversions_value,
          metrics.ctr,
          metrics.average_cpc
        FROM customer
        WHERE segments.date DURING ${date_range}
      `);

      const overview = rows[0]
        ? {
            account_name: rows[0].customer?.descriptive_name,
            account_id: rows[0].customer?.id,
            impressions: rows[0].metrics?.impressions,
            clicks: rows[0].metrics?.clicks,
            cost: rows[0].metrics?.cost_micros
              ? (
                  Number(rows[0].metrics.cost_micros) / 1_000_000
                ).toFixed(2)
              : null,
            conversions: rows[0].metrics?.conversions,
            conversion_value: rows[0].metrics?.conversions_value,
            ctr: rows[0].metrics?.ctr,
            avg_cpc: rows[0].metrics?.average_cpc,
            date_range,
          }
        : { error: "No data returned" };

      return {
        content: [{ type: "text", text: JSON.stringify(overview, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  }
);

// --- Start ---

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
