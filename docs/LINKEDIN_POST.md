# LinkedIn post

Image: [docs/one-pager.png](one-pager.png)

---

Your E2E suite passes. Is your session cookie readable from JavaScript?

Functional tests won't tell you. So I built a Playwright Security Smoke POC that checks it in the same `npx playwright test` run as the rest of your suite.

What it does (26 tests, 4 specs, against a local OWASP Juice Shop):
• Security headers via response.headers()
• Session cookie flags (HttpOnly, Secure, SameSite) via context.cookies()
• Auth boundaries: protected APIs return 401 without a session, 200 with one
• Reflected input on the search page

Known gaps are asserted as actual behaviour, and the secure expectation stays as a test.fail(...). CI stays green (22 passed + 4 expected failures), and when a gap gets fixed, the test tells you.

For QA engineers and SDETs who want cheap security guard rails next to their E2E tests. Only test systems you own or are authorised to test.

Repo: https://github.com/MrCocaCola2088/playwright-security-poc

Join the network → https://humanevolution.online

#Playwright #QA #HumanEvolution #TestAutomation #AppSec
