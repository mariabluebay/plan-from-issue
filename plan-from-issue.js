#!/usr/bin/env node

import { Octokit } from '@octokit/rest';
import Anthropic from '@anthropic-ai/sdk';

// Initialize clients
const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ANSI color codes for better formatting
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error('\n❌ Missing issue number\n');
    console.log(`${colors.bright}Usage:${colors.reset} node plan-from-issue.js <issue-number> [owner] [repo]\n`);
    console.log(`${colors.bright}Example:${colors.reset}\n`);
    console.log(`  node plan-from-issue.js 42`);
    console.log(`  node plan-from-issue.js 42 facebook react\n`);
    console.log(`${colors.bright}Environment variables required:${colors.reset}`);
    console.log(`  GITHUB_TOKEN - GitHub personal access token`);
    console.log(`  ANTHROPIC_API_KEY - Anthropic API key`);
    console.log(`  GITHUB_REPOSITORY - optional, format: owner/repo\n`);
    process.exit(1);
  }

  const issueNumber = parseInt(args[0], 10);

  if (isNaN(issueNumber)) {
    console.error('\n❌ Issue number must be a valid integer\n');
    process.exit(1);
  }

  let owner, repo;

  if (args.length >= 3) {
    owner = args[1];
    repo = args[2];
  } else if (process.env.GITHUB_REPOSITORY) {
    const [envOwner, envRepo] = process.env.GITHUB_REPOSITORY.split('/');
    owner = envOwner;
    repo = envRepo;
  } else {
    console.error('\n❌ Repository not specified\n');
    console.log(`Provide as arguments:`);
    console.log(`  node plan-from-issue.js <issue> <owner> <repo>\n`);
    console.log(`Or set GITHUB_REPOSITORY environment variable (format: owner/repo)\n`);
    process.exit(1);
  }

  return { issueNumber, owner, repo };
}

// Fetch issue from GitHub
async function fetchIssue(owner, repo, issueNumber) {
  try {
    console.log(`\n📥 Fetching issue #${issueNumber} from ${colors.cyan}${owner}/${repo}${colors.reset}...`);

    const response = await octokit.issues.get({
      owner,
      repo,
      issue_number: issueNumber,
    });

    return {
      title: response.data.title,
      body: response.data.body || '',
      number: response.data.number,
      url: response.data.html_url,
    };
  } catch (error) {
    if (error.status === 404) {
      console.error(`\n❌ Issue #${issueNumber} not found in ${owner}/${repo}`);
    } else if (error.status === 401) {
      console.error('\n❌ Authentication failed with GitHub');
      console.error(`${colors.dim}Make sure your GITHUB_TOKEN is valid${colors.reset}`);
    } else {
      console.error(`\n❌ Failed to fetch issue: ${error.message}`);
    }
    process.exit(1);
  }
}

// Generate implementation plan using Claude with retry logic
async function generatePlan(issue, maxRetries = 3) {
  const systemPrompt = `You are a software engineer creating quick implementation plans.
Provide concise, actionable steps. Be brief but complete.`;

  const userPrompt = `Create a brief implementation plan for this issue:

Title: ${issue.title}
Description: ${issue.body || 'No description provided'}

List the key steps, effort level, risks, and testing approach. Keep it concise.`;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`\n🤖 Generating implementation plan with Claude...`);

      const message = await anthropic.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: userPrompt,
          },
        ],
      });

      // Extract text from response
      const planText = message.content
          .filter((block) => block.type === 'text')
          .map((block) => block.text)
          .join('\n');

      return planText;
    } catch (error) {
      const isOverloaded = error.error?.error?.type === 'overloaded_error';
      const isRateLimit = error.status === 529;

      if ((isOverloaded || isRateLimit) && attempt < maxRetries) {
        const waitTime = Math.pow(2, attempt) * 1000;
        const waitSeconds = waitTime / 1000;
        console.log(
            `\n⏳ API busy (attempt ${attempt}/${maxRetries}). Waiting ${waitSeconds}s before retry...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        continue;
      }

      if (error.status === 401) {
        console.error('\n❌ Authentication failed with Anthropic');
        console.error(`${colors.dim}Make sure your ANTHROPIC_API_KEY is valid${colors.reset}`);
      } else if (error.error?.error?.type === 'invalid_request_error') {
        console.error(`\n❌ Invalid API request: ${error.message}`);
      } else if (isOverloaded || isRateLimit) {
        console.error(
            `\n❌ API overloaded after ${maxRetries} retries`
        );
        console.error(`${colors.dim}Please wait a moment and try again${colors.reset}`);
      } else {
        console.error(`\n❌ Error generating plan: ${error.message}`);
      }
      process.exit(1);
    }
  }
}

// Post plan as comment on GitHub issue
async function postComment(owner, repo, issueNumber, plan) {
  try {
    console.log(`\n📝 Posting plan as comment on issue...`);

    const commentBody = `## 📋 Implementation Plan

${plan}

---
*Generated by Claude using AI analysis*`;

    await octokit.issues.createComment({
      owner,
      repo,
      issue_number: issueNumber,
      body: commentBody,
    });

    console.log(`✅ Successfully posted comment on issue #${issueNumber}`);
  } catch (error) {
    if (error.status === 404) {
      console.error(`\n⚠️  Issue #${issueNumber} not found`);
    } else if (error.status === 401) {
      console.error('\n❌ Authentication failed with GitHub');
      console.error(`${colors.dim}Make sure your GITHUB_TOKEN has permission to comment${colors.reset}`);
    } else {
      console.error(`\n❌ Error posting comment: ${error.message}`);
    }
    process.exit(1);
  }
}

// Format and print plan to terminal with markdown styling
function printPlan(issue, plan) {
  const separator = '─'.repeat(80);

  console.log(`\n${colors.bright}${colors.cyan}${separator}${colors.reset}`);
  console.log(`${colors.bright}📋 IMPLEMENTATION PLAN${colors.reset}`);
  console.log(`${colors.bright}Issue #${issue.number}: ${issue.title}${colors.reset}`);
  console.log(`${colors.dim}${issue.url}${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}${separator}${colors.reset}\n`);

  // Format the plan with markdown-style improvements
  const formattedPlan = plan
      .split('\n')
      .map((line) => {
        // Bold headers
        if (line.match(/^#+\s/)) {
          return `${colors.bright}${line}${colors.reset}`;
        }
        // Highlight list items
        if (line.match(/^[-*]\s/)) {
          return `  ${line}`;
        }
        // Code blocks
        if (line.match(/^```/)) {
          return `${colors.dim}${line}${colors.reset}`;
        }
        return line;
      })
      .join('\n');

  console.log(formattedPlan);

  console.log(`\n${colors.bright}${colors.cyan}${separator}${colors.reset}\n`);
}

// Main execution
async function main() {
  console.log(`${colors.bright}🚀 GitHub Issue Implementation Plan Generator${colors.reset}`);
  console.log(`${colors.dim}Powered by Claude AI${colors.reset}`);

  // Validate environment variables
  if (!process.env.GITHUB_TOKEN) {
    console.error('\n❌ GITHUB_TOKEN environment variable is not set');
    console.error(`${colors.dim}Get a token from: https://github.com/settings/tokens${colors.reset}\n`);
    process.exit(1);
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('\n❌ ANTHROPIC_API_KEY environment variable is not set');
    console.error(`${colors.dim}Get a key from: https://console.anthropic.com/${colors.reset}\n`);
    process.exit(1);
  }

  const { issueNumber, owner, repo } = parseArgs();

  try {
    // Fetch the issue
    const issue = await fetchIssue(owner, repo, issueNumber);
    console.log(`✅ Retrieved: "${colors.bright}${issue.title}${colors.reset}"`);

    // Generate implementation plan
    const plan = await generatePlan(issue);
    console.log(`✅ Plan generated successfully`);

    // Print to terminal
    printPlan(issue, plan);

    // Post as comment
    await postComment(owner, repo, issueNumber, plan);

    console.log(`${colors.bright}✨ All done!${colors.reset}\n`);
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}\n`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(`\n❌ Unexpected error: ${error.message}\n`);
  process.exit(1);
});
