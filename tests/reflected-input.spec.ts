/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: OWASP Juice Shop v20.x (LOCAL ONLY – intentionally vulnerable)
 * Entry URLs:  /#/search?q=<term>   (search results, term echoed in #searchValue)
 *              GET /rest/products/search?q=<term>  (JSON product search used by the grid)
 * Main navigation path:
 *   /#/ → app-mat-search-bar#searchQuery (click) → type term → Enter → /#/search?q=<term>
 *   (tests deep-link straight to /#/search?q=… which is the same route)
 *
 * Stable selector / data-testid map:
 *   - #searchQuery (app-mat-search-bar, aria-label "Click to search") + inner input
 *   - #searchValue                 span that echoes the search term (sink under test)
 *   - #search-result-heading       results header
 *   - mat-card.mat-card            product tiles; button[aria-label="Add to Basket"]
 *   - text "No results found"      empty-state card
 *
 * Reflected-input behaviour observed on 2026-12-07 (local v20.5.0):
 *   - q=apple → #searchValue text "apple", 3 product tiles
 *   - q=<iframe src="javascript:alert(`xss`)"> → #searchValue contains a live <iframe>, the alert
 *     dialog fires ("xss"), grid shows "No results found"  ⇒ DOM-based XSS (bypassSecurityTrustHtml)
 *
 * Known dynamic / flaky regions:
 *   - Product grid loads asynchronously after /rest/products/search resolves.
 *   - Paginator (mat-paginator, "Items per page") re-renders with result count.
 *   - Challenge-solved card ("DOM XSS") and snackbars appear asynchronously after the payload runs.
 *   - JS dialogs: always register page.on('dialog') BEFORE navigating with a payload.
 * -----------------------------------------------
 */
import { test, expect } from '../fixtures/security';

const XSS_PAYLOAD = '<iframe src="javascript:alert(`xss`)">';
const MARKER_PAYLOAD = '<b id="he-probe">he-probe</b>';

test.describe('Reflected input on search (#searchValue)', () => {
  test('benign term is echoed as text and returns products', async ({ searchPage }) => {
    await searchPage.search('apple');
    await expect(searchPage.searchValue).toHaveText('apple');
    await expect(searchPage.productCards.first()).toBeVisible();
    await expect(searchPage.productCards).toHaveCount(3);
  });

  test('documented actual behaviour: HTML in q is rendered as markup (DOM XSS)', async ({ searchPage, quietPage }) => {
    const dialogs: string[] = [];
    quietPage.on('dialog', async (d) => {
      dialogs.push(d.message());
      await d.dismiss();
    });
    await searchPage.search(XSS_PAYLOAD);
    await expect(searchPage.noResults).toBeVisible();
    // Actual (vulnerable) behaviour – asserted so a fix is noticed as a change:
    await expect(searchPage.searchValue.locator('iframe')).toHaveCount(1);
    await expect.poll(() => dialogs).toContain('xss');
    test.info().annotations.push({
      type: 'secure expectation',
      description: 'The term should be output-encoded: #searchValue text equals the raw payload and no element/dialog is created.',
    });
  });

  test('documented actual behaviour: injected element is reachable in the DOM', async ({ searchPage, quietPage }) => {
    await searchPage.search(MARKER_PAYLOAD);
    await expect(quietPage.locator('#searchValue #he-probe')).toHaveText('he-probe');
  });

  test('secure expectation: search term is output-encoded', async ({ searchPage, quietPage }) => {
    test.fail(true, 'Known DOM XSS in OWASP Juice Shop search – remove test.fail once the sink is encoded');
    quietPage.on('dialog', (d) => d.dismiss());
    await searchPage.search(MARKER_PAYLOAD);
    await expect(searchPage.searchValue).toHaveText(MARKER_PAYLOAD, { timeout: 3_000 });
    await expect(quietPage.locator('#he-probe')).toHaveCount(0);
  });

  test('search API treats the payload as data (JSON, no reflection in a HTML context)', async ({ request }) => {
    const res = await request.get(`/rest/products/search?q=${encodeURIComponent(MARKER_PAYLOAD)}`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expect(body.status).toBe('success');
    expect(body.data).toEqual([]);
  });
});
