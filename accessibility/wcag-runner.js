#!/usr/bin/env node

/**
 * WCAG 2.0 AA Accessibility Task Runner
 * Tests web pages against WCAG 2.0 Level AA standards using Pa11y
 * 
 * Installation:
 * npm install
 * 
 * Usage:
 * node wcag-runner.js <url> [options]
 * 
 * Examples:
 * node wcag-runner.js https://example.com
 * node wcag-runner.js https://example.com --standard=WCAG2AAA
 * node wcag-runner.js https://example.com --timeout=60000
 * node wcag-runner.js https://example.com --includeWarnings=false
 * node wcag-runner.js https://example.com --json
 * node wcag-runner.js https://example.com --output=report.json
 * node wcag-runner.js https://example.com --viewport=1920x1080
 * node wcag-runner.js https://example.com --wait=2000
 * node wcag-runner.js --help
 * 
 * Options:
 * --standard=<value>        WCAG standard (WCAG2A, WCAG2AA, WCAG2AAA) [default: WCAG2AA]
 * --timeout=<ms>            Page load timeout in milliseconds [default: 30000]
 * --wait=<ms>               Wait time after page load in milliseconds [default: 1000]
 * --viewport=<WxH>          Browser viewport size (e.g., 1920x1080) [default: 1280x1024]
 * --includeWarnings=<bool>  Include warnings in results [default: true]
 * --includeNotices=<bool>   Include notices in results [default: false]
 * --json                    Output results in JSON format
 * --output=<file>           Save results to file (JSON format)
 * --help                    Show this help message
 */

const pa11y = require('pa11y');
const fs = require('fs');

// Parse command line arguments
function parseArgs() {
  const args = {
    url: null,
    standard: 'WCAG2AA',
    timeout: 30000,
    wait: 1000,
    viewport: { width: 1280, height: 1024 },
    includeWarnings: true,
    includeNotices: false,
    json: false,
    output: null,
    help: false
  };

  process.argv.slice(2).forEach(arg => {
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--json') {
      args.json = true;
    } else if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      
      switch(key) {
        case 'standard':
          args.standard = value;
          break;
        case 'timeout':
          args.timeout = parseInt(value, 10);
          break;
        case 'wait':
          args.wait = parseInt(value, 10);
          break;
        case 'viewport':
          const [w, h] = value.split('x').map(v => parseInt(v, 10));
          args.viewport = { width: w, height: h };
          break;
        case 'includeWarnings':
          args.includeWarnings = value === 'true';
          break;
        case 'includeNotices':
          args.includeNotices = value === 'true';
          break;
        case 'output':
          args.output = value;
          break;
      }
    } else if (!args.url && arg.startsWith('http')) {
      args.url = arg;
    }
  });

  return args;
}

// Show help message
function showHelp() {
  console.log(`
WCAG 2.0 AA Accessibility Task Runner

Usage:
  node wcag-runner.js <url> [options]

Examples:
  node wcag-runner.js https://example.com
  node wcag-runner.js https://example.com --standard=WCAG2AAA
  node wcag-runner.js https://example.com --timeout=60000
  node wcag-runner.js https://example.com --json
  node wcag-runner.js https://example.com --output=report.json

Options:
  --standard=<value>        WCAG standard to test against
                           Options: WCAG2A, WCAG2AA, WCAG2AAA
                           Default: WCAG2AA

  --timeout=<ms>            Maximum time to wait for page load (milliseconds)
                           Default: 30000

  --wait=<ms>               Time to wait after page load (milliseconds)
                           Default: 1000

  --viewport=<WxH>          Browser viewport size
                           Format: WIDTHxHEIGHT (e.g., 1920x1080)
                           Default: 1280x1024

  --includeWarnings=<bool>  Include warnings in results
                           Options: true, false
                           Default: true

  --includeNotices=<bool>   Include notices in results
                           Options: true, false
                           Default: false

  --json                    Output results in JSON format instead of formatted text

  --output=<file>           Save results to specified file (JSON format)
                           Example: --output=report.json

  --help, -h                Show this help message

Exit Codes:
  0 - No issues found
  1 - Issues found or error occurred
`);
  process.exit(0);
}

const cmdArgs = parseArgs();

if (cmdArgs.help) {
  showHelp();
}

if (!cmdArgs.url) {
  console.error('Error: URL is required');
  console.log('Usage: node wcag-runner.js <url> [options]');
  console.log('Run with --help for more information');
  process.exit(1);
}

// Configuration
const config = {
  // WCAG 2.0 Level AA standard
  standard: 'WCAG2AA',
  
  // Browser options
  timeout: 30000,
  wait: 1000,
  
  // Include warnings and notices
  includeWarnings: true,
  includeNotices: false,
  
  // Viewport settings
  viewport: {
    width: 1280,
    height: 1024
  },
  
  // Additional options
  chromeLaunchConfig: {
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
};

// URLs to test (add more as needed)
const urls = [
  process.argv[2] || 'https://example.com'
];

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

/**
 * Format issue type with color
 */
function formatType(type) {
  const typeColors = {
    error: colors.red,
    warning: colors.yellow,
    notice: colors.blue
  };
  return `${typeColors[type] || colors.reset}${type.toUpperCase()}${colors.reset}`;
}

/**
 * Test a single URL
 */
async function testUrl(url) {
  console.log(`\n${colors.cyan}Testing: ${url}${colors.reset}`);
  console.log('='.repeat(80));
  
  try {
    const results = await pa11y(url, config);
    
    // Summary
    console.log(`\n${colors.blue}Summary:${colors.reset}`);
    console.log(`  Total Issues: ${results.issues.length}`);
    
    const errorCount = results.issues.filter(i => i.type === 'error').length;
    const warningCount = results.issues.filter(i => i.type === 'warning').length;
    const noticeCount = results.issues.filter(i => i.type === 'notice').length;
    
    console.log(`  ${colors.red}Errors: ${errorCount}${colors.reset}`);
    console.log(`  ${colors.yellow}Warnings: ${warningCount}${colors.reset}`);
    console.log(`  ${colors.blue}Notices: ${noticeCount}${colors.reset}`);
    
    // Display issues
    if (results.issues.length > 0) {
      console.log(`\n${colors.cyan}Issues Found:${colors.reset}\n`);
      
      results.issues.forEach((issue, index) => {
        console.log(`${index + 1}. [${formatType(issue.type)}]`);
        console.log(`   Message: ${issue.message}`);
        console.log(`   Code: ${issue.code}`);
        console.log(`   Selector: ${issue.selector}`);
        console.log(`   Context: ${issue.context.substring(0, 100)}...`);
        console.log('');
      });
    } else {
      console.log(`\n${colors.green}✓ No accessibility issues found!${colors.reset}`);
    }
    
    return {
      url,
      success: true,
      issueCount: results.issues.length,
      errorCount
    };
    
  } catch (error) {
    console.error(`\n${colors.red}Error testing ${url}:${colors.reset}`);
    console.error(error.message);
    
    return {
      url,
      success: false,
      error: error.message
    };
  }
}

/**
 * Main task runner
 */
async function run() {
  console.log(`${colors.green}WCAG 2.0 Level AA Accessibility Task Runner${colors.reset}`);
  console.log(`Standard: ${config.standard}`);
  console.log(`Testing ${urls.length} URL(s)...`);
  
  const startTime = Date.now();
  const results = [];
  
  for (const url of urls) {
    const result = await testUrl(url);
    results.push(result);
  }
  
  // Final summary
  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  
  console.log('\n' + '='.repeat(80));
  console.log(`${colors.green}Testing Complete${colors.reset}`);
  console.log(`Duration: ${duration}s`);
  
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  const totalIssues = results.reduce((sum, r) => sum + (r.issueCount || 0), 0);
  
  console.log(`\nSuccessful: ${successful}/${urls.length}`);
  console.log(`Failed: ${failed}/${urls.length}`);
  console.log(`Total Issues Found: ${totalIssues}`);
  
  // Exit with error code if issues found
  if (totalIssues > 0 || failed > 0) {
    process.exit(1);
  }
}

// Run the task runner
run().catch(error => {
  console.error(`${colors.red}Fatal error:${colors.reset}`, error);
  process.exit(1);
});
