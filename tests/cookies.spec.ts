/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: OWASP Juice Shop v20.x (LOCAL ONLY)
 * Entry URLs:  /#/  (first visit shows overlays) · /#/login
 * Main navigation path:
 *   /#/ → close welcome dialog → dismiss cookie banner → #navbarAccount → #navbarLoginButton
 *   → /#/login → fill #email / #password → #loginButton → redirect to /#/search
 *   → #navbarAccount → #navbarLogoutButton (logout)
 *
 * Stable selector / data-testid map:
 *   - button[aria-label="Close Welcome Banner"]           (inside mat-dialog-container)
 *   - a[aria-label="dismiss cookie message"] (role=button) cookie banner "Me want it!"
 *   - .cc-window gets class "cc-invisible" once dismissed
 *   - #navbarAccount · #navbarLoginButton · #navbarLogoutButton
 *   - #email · #password · #loginButton · #rememberMe · .error (login error text)
 *
 * Cookies observed on 2026-12-07 (local v20.5.0):
 *   language, welcomebanner_status=dismiss, cookieconsent_status=dismiss  (set by client JS)
 *   token = JWT, written by client JS after POST /rest/user/login (no Set-Cookie header),
 *   httpOnly=false, secure=false, sameSite=Lax. Also localStorage.token + sessionStorage.bid.
 *
 * Known dynamic / flaky regions:
 *   - Welcome dialog animates in (mdc-dialog--opening) – wait for the close button, not a timeout.
 *   - Cookie banner is hidden via CSS class, not removed from the DOM.
 *   - Snackbars (mat-snack-bar-container) e.g. "Language has been changed…", challenge-solved
 *     notification cards (mat-card.accent-notification) appear asynchronously.
 * -----------------------------------------------
 */
import { test, expect } from '../fixtures/security';
import { BasePage, LoginPage } from '../pages';

test.describe('Cookie flags & session storage', () => {
  test('overlay dismissal persists as client cookies', async ({ page, context }) => {
    const app = new BasePage(page);
    await app.goto('/#/');
    await app.dismissOverlays();
    const cookies = Object.fromEntries((await context.cookies()).map((c) => [c.name, c]));
    expect(cookies['welcomebanner_status']?.value).toBe('dismiss');
    expect(cookies['cookieconsent_status']?.value).toBe('dismiss');
  });

  test('session token after UI login – documents actual flags', async ({ page, context, testUser }) => {
    const login = new LoginPage(page);
    await login.goto('/#/');
    await login.dismissOverlays();
    await login.openViaAccountMenu();
    await expect(page).toHaveURL(/#\/login/);
    const res = await login.login(testUser.email, testUser.password);
    expect(res.status()).toBe(200);
    // The server does NOT issue the session cookie itself – the SPA writes it with document.cookie.
    expect(res.headers()['set-cookie']).toBeUndefined();
    await expect(page).toHaveURL(/#\/search/);

    const token = (await context.cookies()).find((c) => c.name === 'token');
    expect(token, 'token cookie').toBeDefined();
    // Actual behaviour of the intentionally vulnerable app:
    expect(token!.httpOnly).toBe(false);
    expect(token!.secure).toBe(false);
    expect(token!.sameSite).toBe('Lax');
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(token!.value);
    test.info().annotations.push({
      type: 'secure expectation',
      description: 'Session cookie should be Set-Cookie with HttpOnly; Secure; SameSite=Lax|Strict and never readable from JS.',
    });
  });

  test('secure expectation: session cookie is HttpOnly', async ({ page, context, testUser }) => {
    test.fail(true, 'Known gap in OWASP Juice Shop: token cookie is written by JS, readable via document.cookie');
    const login = new LoginPage(page);
    await login.goto('/#/');
    await login.dismissOverlays();
    await login.open();
    await login.login(testUser.email, testUser.password);
    await expect(page).toHaveURL(/#\/search/);
    const token = (await context.cookies()).find((c) => c.name === 'token');
    expect(token?.httpOnly).toBe(true);
  });

  test('logout clears the session from cookies and storage', async ({ loginPage, quietPage, context, testUser }) => {
    await loginPage.open();
    await loginPage.login(testUser.email, testUser.password);
    await expect(quietPage).toHaveURL(/#\/search/);
    await loginPage.logout();
    await expect.poll(async () => (await context.cookies()).some((c) => c.name === 'token')).toBe(false);
    expect(await quietPage.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });
});
