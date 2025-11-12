bash# Basic test
node cli-seo-test.js https://example.com

# Desktop version
node cli-seo-test.js https://example.com --strategy=desktop

# Only test SEO and accessibility
node cli-seo-test.js https://example.com --categories=seo,accessibility

# Set minimum score threshold (fails if below 80)
node cli-seo-test.js https://example.com --threshold=80

# Output as JSON
node cli-seo-test.js https://example.com --json > results.json

# Save to file
node cli-seo-test.js https://example.com --output=report.json

# Verbose mode
node cli-seo-test.js https://example.com --verbose
