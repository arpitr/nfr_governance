Available Options:
Basic Usage:
bashnode wcag-runner.js https://example.com
WCAG Standard:
bash# Test against WCAG 2.0 Level A
node wcag-runner.js https://example.com --standard=WCAG2A

# Test against WCAG 2.0 Level AAA
node wcag-runner.js https://example.com --standard=WCAG2AAA
Timeout & Wait:
bash# Increase timeout for slow-loading pages
node wcag-runner.js https://example.com --timeout=60000

# Wait 2 seconds after page load
node wcag-runner.js https://example.com --wait=2000
Viewport Size:
bash# Test with mobile viewport
node wcag-runner.js https://example.com --viewport=375x667

# Test with desktop viewport
node wcag-runner.js https://example.com --viewport=1920x1080
Include/Exclude Issues:
bash# Exclude warnings
node wcag-runner.js https://example.com --includeWarnings=false

# Include notices
node wcag-runner.js https://example.com --includeNotices=true
Output Formats:
bash# JSON output to console
node wcag-runner.js https://example.com --json

# Save to file
node wcag-runner.js https://example.com --output=report.json

# Both formatted output and save to file
node wcag-runner.js https://example.com --output=report.json
Help:
bashnode wcag-runner.js --help
Combine Multiple Options:
bashnode wcag-runner.js https://example.com --standard=WCAG2AAA --viewport=1920x1080 --timeout=60000 --json --output=report.json
The tool now provides maximum flexibility for different testing scenarios!
