#!/usr/bin/env node

/**
 * CLI PageSpeed SEO Task Runner
 * 
 * Installation:
 * 1. Save this as: cli-seo-test.js
 * 2. Make executable: chmod +x cli-seo-test.js
 * 3. Install: npm link (or use: node cli-seo-test.js)
 * 
 * Usage:
 * $ seo-test https://example.com
 * $ seo-test https://example.com --strategy=desktop
 * $ seo-test https://example.com --json > results.json
 * $ seo-test https://example.com --categories=seo,accessibility
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m'
};

class PageSpeedCLI {
  constructor() {
    this.apiKey = process.env.PAGESPEED_API_KEY || '';
    this.baseUrl = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
  }

  /**
   * Parse command line arguments
   */
  parseArgs() {
    const args = process.argv.slice(2);
    const options = {
      url: null,
      strategy: 'mobile',
      categories: ['performance', 'accessibility', 'best-practices', 'seo'],
      json: false,
      output: null,
      threshold: 0,
      verbose: false,
      help: false
    };

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];

      if (arg === '--help' || arg === '-h') {
        options.help = true;
      } else if (arg === '--json') {
        options.json = true;
      } else if (arg === '--verbose' || arg === '-v') {
        options.verbose = true;
      } else if (arg.startsWith('--strategy=')) {
        options.strategy = arg.split('=')[1];
      } else if (arg.startsWith('--categories=')) {
        options.categories = arg.split('=')[1].split(',');
      } else if (arg.startsWith('--output=')) {
        options.output = arg.split('=')[1];
      } else if (arg.startsWith('--threshold=')) {
        options.threshold = parseInt(arg.split('=')[1]);
      } else if (!arg.startsWith('--') && !options.url) {
        options.url = arg;
      }
    }

    return options;
  }

  /**
   * Show help message
   */
  showHelp() {
    console.log(`
${colors.bright}PageSpeed SEO Task Runner${colors.reset}

${colors.cyan}USAGE:${colors.reset}
  seo-test <url> [options]

${colors.cyan}ARGUMENTS:${colors.reset}
  url                    URL to test

${colors.cyan}OPTIONS:${colors.reset}
  --strategy=<type>      Strategy: 'mobile' or 'desktop' (default: mobile)
  --categories=<list>    Comma-separated: performance,accessibility,best-practices,seo
  --threshold=<score>    Minimum score required to pass (0-100, default: 0)
  --json                 Output results as JSON
  --output=<file>        Save results to file
  --verbose, -v          Show detailed output
  --help, -h             Show this help message

${colors.cyan}ENVIRONMENT:${colors.reset}
  PAGESPEED_API_KEY      Google PageSpeed API key (required)

${colors.cyan}EXAMPLES:${colors.reset}
  # Test a URL
  $ seo-test https://example.com

  # Test desktop version with threshold
  $ seo-test https://example.com --strategy=desktop --threshold=80

  # Test only SEO and accessibility
  $ seo-test https://example.com --categories=seo,accessibility

  # Output as JSON
  $ seo-test https://example.com --json > results.json

  # Save to file
  $ seo-test https://example.com --output=report.json

${colors.cyan}EXIT CODES:${colors.reset}
  0  All tests passed (or no threshold set)
  1  One or more tests failed to meet threshold
  2  Error occurred (invalid URL, API error, etc.)

${colors.cyan}SETUP:${colors.reset}
  1. Get API key: https://developers.google.com/speed/docs/insights/v5/get-started
  2. Set environment variable:
     export PAGESPEED_API_KEY=your_key_here
  3. Or create .env file in project root
`);
  }

  /**
   * Make HTTP request
   */
  async makeRequest(url) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      
      protocol.get(url, (res) => {
        let data = '';
        
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          if (res.statusCode !== 200) {
            reject(new Error(`API returned status ${res.statusCode}: ${data}`));
          } else {
            try {
              resolve(JSON.parse(data));
            } catch (e) {
              reject(new Error('Invalid JSON response'));
            }
          }
        });
      }).on('error', reject);
    });
  }

  /**
   * Test URL with PageSpeed API
   */
  async testUrl(url, options) {
    if (!this.apiKey) {
      throw new Error('PAGESPEED_API_KEY environment variable not set');
    }

    const params = new URLSearchParams({
      url: url,
      key: this.apiKey,
      strategy: options.strategy
    });

    options.categories.forEach(cat => params.append('category', cat));

    const apiUrl = `${this.baseUrl}?${params.toString()}`;

    if (options.verbose) {
      console.log(`${colors.gray}Requesting: ${apiUrl}${colors.reset}\n`);
    }

    return await this.makeRequest(apiUrl);
  }

  /**
   * Parse and format results
   */
  parseResults(data) {
    const lighthouse = data.lighthouseResult;
    const categories = lighthouse.categories;

    const results = {
      url: lighthouse.finalUrl,
      fetchTime: lighthouse.fetchTime,
      strategy: lighthouse.configSettings.formFactor,
      scores: {},
      audits: {},
      metrics: {}
    };

    // Extract scores
    if (categories.performance) {
      results.scores.performance = Math.round(categories.performance.score * 100);
    }
    if (categories.accessibility) {
      results.scores.accessibility = Math.round(categories.accessibility.score * 100);
    }
    if (categories['best-practices']) {
      results.scores.bestPractices = Math.round(categories['best-practices'].score * 100);
    }
    if (categories.seo) {
      results.scores.seo = Math.round(categories.seo.score * 100);
    }

    // Extract key SEO audits
    const audits = lighthouse.audits;
    results.audits = {
      viewport: this.getAuditResult(audits.viewport),
      documentTitle: this.getAuditResult(audits['document-title']),
      metaDescription: this.getAuditResult(audits['meta-description']),
      httpStatusCode: this.getAuditResult(audits['http-status-code']),
      linkText: this.getAuditResult(audits['link-text']),
      crawlable: this.getAuditResult(audits['is-crawlable']),
      imageAlt: this.getAuditResult(audits['image-alt']),
      canonical: this.getAuditResult(audits.canonical),
      hreflang: this.getAuditResult(audits.hreflang),
      structuredData: this.getAuditResult(audits['structured-data'])
    };

    // Extract metrics
    results.metrics = {
      fcp: audits['first-contentful-paint']?.displayValue,
      lcp: audits['largest-contentful-paint']?.displayValue,
      tbt: audits['total-blocking-time']?.displayValue,
      cls: audits['cumulative-layout-shift']?.displayValue,
      si: audits['speed-index']?.displayValue
    };

    return results;
  }

  /**
   * Get audit result
   */
  getAuditResult(audit) {
    if (!audit) return null;
    return {
      score: audit.score,
      title: audit.title,
      description: audit.description,
      passed: audit.score === 1
    };
  }

  /**
   * Print formatted report
   */
  printReport(results, options) {
    const { url, fetchTime, strategy, scores, audits, metrics } = results;

    console.log(`\n${'='.repeat(70)}`);
    console.log(`${colors.bright}${colors.cyan}PAGESPEED INSIGHTS REPORT${colors.reset}`);
    console.log('='.repeat(70));
    console.log(`${colors.bright}URL:${colors.reset} ${url}`);
    console.log(`${colors.bright}Strategy:${colors.reset} ${strategy}`);
    console.log(`${colors.bright}Tested:${colors.reset} ${new Date(fetchTime).toLocaleString()}`);
    console.log('');

    // Scores
    console.log(`${colors.bright}📊 SCORES:${colors.reset}`);
    if (scores.performance !== undefined) {
      console.log(`   Performance:    ${this.colorizeScore(scores.performance)}`);
    }
    if (scores.accessibility !== undefined) {
      console.log(`   Accessibility:  ${this.colorizeScore(scores.accessibility)}`);
    }
    if (scores.bestPractices !== undefined) {
      console.log(`   Best Practices: ${this.colorizeScore(scores.bestPractices)}`);
    }
    if (scores.seo !== undefined) {
      console.log(`   SEO:            ${this.colorizeScore(scores.seo)}`);
    }
    console.log('');

    // Check threshold
    if (options.threshold > 0) {
      const failedScores = [];
      Object.entries(scores).forEach(([key, score]) => {
        if (score < options.threshold) {
          failedScores.push(`${key}: ${score}`);
        }
      });

      if (failedScores.length > 0) {
        console.log(`${colors.red}${colors.bright}⚠️  THRESHOLD CHECK FAILED${colors.reset}`);
        console.log(`   Required: ${options.threshold}+`);
        console.log(`   Failed: ${failedScores.join(', ')}`);
        console.log('');
      }
    }

    // SEO Audits
    if (audits && Object.keys(audits).length > 0) {
      console.log(`${colors.bright}🔍 SEO AUDITS:${colors.reset}`);
      Object.entries(audits).forEach(([key, audit]) => {
        if (audit) {
          const icon = audit.passed ? `${colors.green}✅` : `${colors.red}❌`;
          console.log(`   ${icon} ${audit.title}${colors.reset}`);
          if (!audit.passed && options.verbose) {
            console.log(`      ${colors.gray}${audit.description}${colors.reset}`);
          }
        }
      });
      console.log('');
    }

    // Core Web Vitals
    if (metrics && Object.keys(metrics).some(k => metrics[k])) {
      console.log(`${colors.bright}⚡ CORE WEB VITALS:${colors.reset}`);
      if (metrics.fcp) console.log(`   First Contentful Paint:   ${metrics.fcp}`);
      if (metrics.lcp) console.log(`   Largest Contentful Paint: ${metrics.lcp}`);
      if (metrics.tbt) console.log(`   Total Blocking Time:      ${metrics.tbt}`);
      if (metrics.cls) console.log(`   Cumulative Layout Shift:  ${metrics.cls}`);
      if (metrics.si) console.log(`   Speed Index:              ${metrics.si}`);
      console.log('');
    }

    console.log('='.repeat(70) + '\n');
  }

  /**
   * Colorize score based on value
   */
  colorizeScore(score) {
    let color = colors.red;
    if (score >= 90) color = colors.green;
    else if (score >= 50) color = colors.yellow;
    
    return `${color}${score}/100${colors.reset}`;
  }

  /**
   * Main execution
   */
  async run() {
    try {
      const options = this.parseArgs();

      if (options.help) {
        this.showHelp();
        process.exit(0);
      }

      if (!options.url) {
        console.error(`${colors.red}Error: URL argument required${colors.reset}`);
        console.log('Run with --help for usage information');
        process.exit(2);
      }

      // Validate URL
      try {
        new URL(options.url);
      } catch (e) {
        console.error(`${colors.red}Error: Invalid URL: ${options.url}${colors.reset}`);
        process.exit(2);
      }

      // Show progress
      if (!options.json) {
        console.log(`\n${colors.cyan}Testing ${options.url}...${colors.reset}`);
        console.log(`${colors.gray}Strategy: ${options.strategy}${colors.reset}`);
        console.log(`${colors.gray}Categories: ${options.categories.join(', ')}${colors.reset}\n`);
      }

      // Run test
      const data = await this.testUrl(options.url, options);
      const results = this.parseResults(data);

      // Output results
      if (options.json) {
        const output = JSON.stringify(results, null, 2);
        if (options.output) {
          fs.writeFileSync(options.output, output);
          console.log(`Results saved to ${options.output}`);
        } else {
          console.log(output);
        }
      } else {
        this.printReport(results, options);
        
        if (options.output) {
          fs.writeFileSync(options.output, JSON.stringify(results, null, 2));
          console.log(`${colors.green}Results saved to ${options.output}${colors.reset}\n`);
        }
      }

      // Check threshold and exit
      if (options.threshold > 0) {
        const failed = Object.values(results.scores).some(score => score < options.threshold);
        process.exit(failed ? 1 : 0);
      }

      process.exit(0);

    } catch (error) {
      console.error(`${colors.red}${colors.bright}Error:${colors.reset} ${error.message}`);
      if (options && options.verbose) {
        console.error(error.stack);
      }
      process.exit(2);
    }
  }
}

// Run CLI
if (require.main === module) {
  const cli = new PageSpeedCLI();
  cli.run();
}

module.exports = PageSpeedCLI;