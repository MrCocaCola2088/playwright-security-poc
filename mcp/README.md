# Using this repo with a Playwright MCP server / coding agent

Every spec in `tests/` starts with an **`@site Navigation Context`** block. It is a small, human-written map of the
application under test (OWASP Juice Shop, local only):

| Field | What the agent gets |
|-------|--------------------|
| Entry URLs | The SPA routes (`/#/login`, `/#/search?q=…`, `/#/basket`, `/#/administration`) and REST endpoints (`/rest/user/login`, `/api/Users`, `/api/Products`, `/rest/basket/:bid`, `/rest/user/whoami`) |
| Main navigation path | How a human gets there: close welcome dialog → dismiss cookie banner → `#navbarAccount` → `#navbarLoginButton` → … |
| Selector map | Real ids / aria-labels taken from the DOM (`#email`, `#password`, `#loginButton`, `#searchValue`, `button[aria-label="Close Welcome Banner"]`, …). Juice Shop has no `data-testid`s, so ids + aria-labels are the stable contract. |
| Dynamic / flaky regions | Welcome dialog, cookie banner (hidden by CSS class), snackbars, challenge-solved cards, async product grid, JS dialogs triggered by payloads |
| Observed security facts | Headers, cookie flags and vulnerable behaviour seen on the day the block was written |

## Suggested agent loop

1. **Start the target locally** – `docker compose up -d` and wait for `GET /rest/admin/application-version` → 200.
   An agent must refuse to point the MCP browser at any host other than `localhost` unless the human confirms
   they own or are authorised to test it (`playwright.config.ts` enforces the same rule).
2. **Read the context block first** instead of crawling. With the Playwright MCP tools:
   - `browser_navigate` → `http://localhost:3000/#/`
   - `browser_click` the element documented as *Close Welcome Banner*, then *dismiss cookie message*
   - `browser_snapshot` and compare the accessibility tree against the selector map
3. **Detect drift.** If a documented selector is missing in the snapshot, update the block *and* the Page Object
   (`pages/*.ts`) in the same change – the block is the contract, the POM is the implementation.
4. **Generate new checks** from the "Observed security facts" lines: a new header, cookie or endpoint becomes a new
   `test(...)` in the matching spec, following the pattern *assert actual behaviour + `test.fail` secure expectation*.
5. **Run** `npx playwright test` and attach `playwright-report/` to the PR.

## Example MCP prompt

> Using the Playwright MCP, open http://localhost:3000/#/ (local Juice Shop only). Follow the navigation path in
> `tests/cookies.spec.ts`, log in with a user registered through `POST /api/Users`, and list every cookie with its
> HttpOnly / Secure / SameSite flags. Compare with the "Cookies observed" section of the block and propose a diff.
