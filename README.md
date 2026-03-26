# Quick Start Guide

## Installation

**Install dependencies:**
```bashgit 
npm install @octokit/rest @anthropic-ai/sdk
```
**Make it executable (optional):**
```bash
chmod +x plan-from-issue.js
```

## Get Your Tokens (Do This Once)

### GitHub Token
- Go to: https://github.com/settings/tokens
- Click "Generate new token (fine-grained personal token)"
- Select scopes: `repo` (for private repos) or `public_repo` (for public only)
- Select Permissions: `issues`(read and write) and `contents`(read)
- Scroll to bottom, click "Generate token"
- Copy it immediately

### Anthropic API Key 
- Go to: https://console.anthropic.com/ if you don't have one
- Click your profile → "API keys"
- Click "Create Key"
- Copy it

---

## Set Up Environment (Do This Once Per Terminal Session)

**Copy and paste these three lines into your terminal:**

```bash
export GITHUB_TOKEN="your_github_token_here"
export ANTHROPIC_API_KEY="your_anthropic_key_here"
export GITHUB_REPOSITORY="owner/repo"
```

**Replace:**
- `your_github_token_here` with your actual GitHub token
- `your_anthropic_key_here` with your actual Anthropic key
- `owner/repo` with your GitHub repo (e.g., `mariabluebay/Claude-test`)

---

## Run the Script

```bash
node plan-from-issue.js 1
```

Replace `1` with any issue number.

---

## What You'll See

✅ Green checkmarks = success
❌ Red X = error
📥 Download icon = fetching
🤖 Robot icon = AI generating
📝 Paper icon = posting to GitHub
⏳ Hourglass = waiting/retrying

---

## Error Messages & Fixes

| Error | Fix |
|-------|-----|
| "GITHUB_TOKEN is not set" | Run the `export GITHUB_TOKEN=...` command again |
| "ANTHROPIC_API_KEY is not set" | Run the `export ANTHROPIC_API_KEY=...` command again |
| "Issue not found" | Check your issue number and GITHUB_REPOSITORY |
| "Authentication failed" | Get new tokens from the links above |
| "API overloaded" | Wait 30 seconds and try again (script auto-retries) |

---

## Optional: Use Different Repository

Instead of setting `GITHUB_REPOSITORY`, pass repo info as arguments:

```bash
node plan-from-issue.js 5 facebook react
```

This analyzes issue #5 from the facebook/react repository.

---

Features:
- 🎨 Color-coded output
- ✨ Better markdown rendering
- 📊 Clearer formatting
- 🚀 Same functionality as original

---

## Notes

- The script fetches the issue from GitHub
- Sends it to Claude for analysis
- Prints the plan in your terminal
- Posts the plan as a comment on the GitHub issue
- That's it! No local files are created or modified
