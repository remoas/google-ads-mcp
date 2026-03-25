#!/usr/bin/env node

/**
 * Interactive setup for Google Ads MCP credentials.
 * Run: npm run auth
 *
 * You need:
 * 1. A Google Ads developer token (from your MCC)
 * 2. OAuth2 client ID + secret (from Google Cloud Console)
 * 3. Your Google Ads customer ID (the 10-digit number, no dashes)
 */

import fs from "fs";
import path from "path";
import os from "os";
import { google } from "googleapis";
import readline from "readline";
import open from "open";

const CONFIG_DIR = path.join(os.homedir(), ".google-ads-mcp");
const CONFIG_PATH = path.join(CONFIG_DIR, "config.json");

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("\n🔧 Google Ads MCP — Credential Setup\n");
  console.log("You'll need:");
  console.log("  1. Google Ads developer token (from your MCC account)");
  console.log(
    "  2. OAuth2 client ID + secret (from Google Cloud Console > APIs & Services > Credentials)"
  );
  console.log("  3. Your Google Ads customer ID (10 digits, no dashes)\n");

  // Load existing config if present
  let existing = {};
  if (fs.existsSync(CONFIG_PATH)) {
    existing = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    console.log(`Found existing config at ${CONFIG_PATH}\n`);
  }

  const developer_token =
    (await ask(
      rl,
      `Developer token${existing.developer_token ? ` [${existing.developer_token.slice(0, 6)}...]` : ""}: `
    )) || existing.developer_token;

  const client_id =
    (await ask(
      rl,
      `OAuth2 client ID${existing.client_id ? ` [${existing.client_id.slice(0, 20)}...]` : ""}: `
    )) || existing.client_id;

  const client_secret =
    (await ask(
      rl,
      `OAuth2 client secret${existing.client_secret ? " [****]" : ""}: `
    )) || existing.client_secret;

  const customer_id =
    (await ask(
      rl,
      `Customer ID (10 digits, no dashes)${existing.customer_id ? ` [${existing.customer_id}]` : ""}: `
    )) || existing.customer_id;

  const login_customer_id =
    (await ask(
      rl,
      `MCC/Manager account ID (leave blank if same as customer ID)${existing.login_customer_id ? ` [${existing.login_customer_id}]` : ""}: `
    )) ||
    existing.login_customer_id ||
    customer_id;

  // OAuth2 flow
  console.log("\nStarting OAuth2 flow...\n");

  const oauth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    "http://localhost:3847/callback"
  );

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/adwords"],
  });

  console.log("Opening browser for authorization...");
  console.log(`If it doesn't open, visit:\n${authUrl}\n`);

  // Start tiny HTTP server to catch the callback
  const { createServer } = await import("http");
  const { URL } = await import("url");

  const refresh_token = await new Promise((resolve, reject) => {
    const srv = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, "http://localhost:3847");
        const code = url.searchParams.get("code");
        if (!code) {
          res.writeHead(400);
          res.end("Missing code parameter");
          return;
        }
        const { tokens } = await oauth2Client.getToken(code);
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(
          "<h2>✅ Authorized!</h2><p>You can close this tab and return to the terminal.</p>"
        );
        srv.close();
        resolve(tokens.refresh_token);
      } catch (err) {
        res.writeHead(500);
        res.end("Error exchanging code: " + err.message);
        reject(err);
      }
    });

    srv.listen(3847, () => {
      open(authUrl).catch(() => {});
    });

    // Timeout after 2 minutes
    setTimeout(() => {
      srv.close();
      reject(new Error("OAuth timeout — no callback received in 2 minutes"));
    }, 120_000);
  });

  if (!refresh_token) {
    console.error(
      "No refresh token received. Make sure you selected 'consent' and the app is not already authorized."
    );
    process.exit(1);
  }

  // Save config
  const config = {
    developer_token,
    client_id,
    client_secret,
    customer_id: customer_id.replace(/-/g, ""),
    login_customer_id: login_customer_id.replace(/-/g, ""),
    refresh_token,
  };

  if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  fs.chmodSync(CONFIG_PATH, 0o600);

  console.log(`\n✅ Config saved to ${CONFIG_PATH}`);
  console.log("\nAdd to your Claude Code MCP config:");
  console.log(
    JSON.stringify(
      {
        mcpServers: {
          "google-ads": {
            command: "node",
            args: [path.resolve("src/index.js")],
          },
        },
      },
      null,
      2
    )
  );

  rl.close();
}

main().catch((err) => {
  console.error("Setup failed:", err.message);
  process.exit(1);
});
