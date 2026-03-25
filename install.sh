#!/bin/bash
set -e

# Google Ads MCP for Claude Code — One-line installer
# Usage: curl -fsSL https://raw.githubusercontent.com/anthropics/google-ads-mcp/main/install.sh | bash

REPO_URL="https://github.com/anthropics/google-ads-mcp.git"
INSTALL_DIR="$HOME/.google-ads-mcp"
SKILLS_DIR="$HOME/.claude/skills"
SETTINGS_FILE="$HOME/.claude/settings.json"

echo ""
echo "🔧 Installing Google Ads MCP for Claude Code..."
echo ""

# Check prerequisites
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is required but not installed."
    echo "   Install it from https://nodejs.org/ (v18+)"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ is required (you have $(node -v))"
    exit 1
fi

# Clone or update
if [ -d "$INSTALL_DIR/repo" ]; then
    echo "📦 Updating existing installation..."
    cd "$INSTALL_DIR/repo"
    git pull --quiet
else
    echo "📦 Downloading..."
    mkdir -p "$INSTALL_DIR"
    git clone --quiet "$REPO_URL" "$INSTALL_DIR/repo"
    cd "$INSTALL_DIR/repo"
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install --quiet 2>/dev/null

# Install skills
echo "📁 Installing Claude Code skills..."
mkdir -p "$SKILLS_DIR"
for skill in mine-search-terms search-term-methodology add-negatives budget-optimizer campaign-overview; do
    rm -rf "$SKILLS_DIR/$skill"
    cp -r "skills/$skill" "$SKILLS_DIR/$skill"
done

# Add MCP server to Claude Code settings
echo "⚙️  Configuring Claude Code MCP..."
MCP_COMMAND="node"
MCP_ARGS="$INSTALL_DIR/repo/src/index.js"

if [ -f "$SETTINGS_FILE" ]; then
    # Check if google-ads is already configured
    if grep -q '"google-ads"' "$SETTINGS_FILE" 2>/dev/null; then
        echo "   MCP server already configured in settings.json"
    else
        # Use node to safely merge into existing settings
        node -e "
const fs = require('fs');
const settings = JSON.parse(fs.readFileSync('$SETTINGS_FILE', 'utf-8'));
if (!settings.mcpServers) settings.mcpServers = {};
settings.mcpServers['google-ads'] = {
    command: '$MCP_COMMAND',
    args: ['$MCP_ARGS']
};
fs.writeFileSync('$SETTINGS_FILE', JSON.stringify(settings, null, 2));
"
        echo "   Added google-ads MCP server to settings.json"
    fi
else
    mkdir -p "$(dirname "$SETTINGS_FILE")"
    cat > "$SETTINGS_FILE" << SETTINGS
{
  "mcpServers": {
    "google-ads": {
      "command": "$MCP_COMMAND",
      "args": ["$MCP_ARGS"]
    }
  }
}
SETTINGS
    echo "   Created settings.json with google-ads MCP server"
fi

echo ""
echo "✅ Installed! Next steps:"
echo ""
echo "   1. Set up Google Ads API credentials:"
echo "      cd $INSTALL_DIR/repo && npm run auth"
echo ""
echo "   2. Restart Claude Code, then try:"
echo "      > How are my campaigns doing?"
echo "      > Mine search terms for my campaigns"
echo "      > Check my impression share"
echo ""
echo "   Need a developer token? https://developers.google.com/google-ads/api/docs/get-started/dev-token"
echo "   Need OAuth credentials? https://console.cloud.google.com/apis/credentials"
echo ""
