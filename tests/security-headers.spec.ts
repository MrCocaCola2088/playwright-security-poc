/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: OWASP Juice Shop v20.x (LOCAL ONLY – docker compose / CI service)
 * Entry URLs:  GET /                      (Angular SPA shell, hash routing /#/...)
 *              GET /api/Products          (public REST list, JSON)
 *              GET /rest/admin/application-version (readiness probe)
 *              GET /rest/basket/1         (protected API → 401 without session)
 * Main navigation path: none – header checks hit the HTTP layer directly via `request`
 *              and the SPA document via page.goto('/') → response.headers().
 *
 * Stable selector / data-testid map (Juice Shop ships no data-testid; ids + aria-labels are stable):
 *   - mat-dialog-container            Welcome banner dialog (first visit)
 *   - button[aria-label="Close Welcome Banner"]
 *   - .cc-window[aria-label="cookieconsent"] + a[aria-label="dismiss cookie message"]
 *   - #navbarAccount                  Account menu trigger
 *
 * Headers observed on 2026-12-07 (local v20.5.0, every route):
 *   X-Content-Type-Options: nosniff | X-Frame-Options: SAMEORIGIN | Permissions-Policy: payment=(self)
 *   Access-Control-Allow-Origin: *   | X-Recruiting: /#/jobs | NO Content-Security-Policy | NO X-Powered-By
 *
 * Known dynamic / flaky regions:
 *   - Date / ETag / Last-Modified headers change per request – never snapshot raw header maps.
 *   - Welcome dialog + cookie banner render after bootstrap (irrelevant for header checks).
 * -----------------------------------------------
 */
import { test, expect } from '../fixtures/security';

const ROUTES = ['/', '/api/Products', '/rest/admin/application-version'];

test.describe('Security headers', () => {
  for (const route of ROUTES) {
    test(`baseline hardening headers on ${route}`, async ({ request }) => {
      const res = await request.get(route);
      expect(res.status()).toBe(200);
      const h = res.headers();
      expect(h['x-content-type-options']).toBe('nosniff');
      expect(h['x-frame-options']).toBe('SAMEORIGIN');
      // Framework fingerprint should not leak
      expect(h['x-powered-by']).toBeUndefined();
    });
  }

  test('SPA document response (browser) carries the same headers', async ({ page }) => {
    const response = await page.goto('/');
    expect(response, 'navigation response').not.toBeNull();
    const h = response!.headers();
    expect(h['content-type']).toContain('text/html');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('SAMEORIGIN');
  });

  test('documented gap: CORS is wide open (actual vulnerable behaviour)', async ({ request }) => {
    test.info().annotations.push({
      type: 'secure expectation',
      description: 'Access-Control-Allow-Origin should be an explicit allow-list, not "*".',
    });
    const res = await request.get('/api/Products', { headers: { Origin: 'https://evil.example' } });
    expect(res.headers()['access-control-allow-origin']).toBe('*');
  });

  test('secure expectation: Content-Security-Policy is present', async ({ request }) => {
    // Juice Shop deliberately ships without CSP. Marked test.fail so CI stays green while the gap is visible;
    // if the app ever adds a CSP this test will "unexpectedly pass" and flag that the doc must be updated.
    test.fail(true, 'Known gap in OWASP Juice Shop: no Content-Security-Policy header');
    const res = await request.get('/');
    expect(res.headers()['content-security-policy']).toBeTruthy();
  });
});
