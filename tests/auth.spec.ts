/**
 * @site Navigation Context
 * -----------------------------------------------
 * Application: OWASP Juice Shop v20.x (LOCAL ONLY)
 * Entry URLs:  /#/login · /#/basket · /#/administration
 *              POST /api/Users (register) · POST /rest/user/login · GET /rest/user/whoami
 *              GET /rest/basket/:bid · GET /api/Users · POST /api/Products
 * Main navigation path:
 *   (fixture) POST /api/Users → POST /rest/user/login → token + bid
 *   UI: /#/login → #email/#password → #loginButton → /#/search → #navbarAccount shows the user email
 *   Anonymous: /#/administration → error page "403 You are not allowed to access this page!"
 *              /#/basket → renders "Your Basket (anonymous)" (no basket API call is made)
 *
 * Stable selector / data-testid map:
 *   - #email · #password · #loginButton · .error ("Invalid email or password.")
 *   - #navbarAccount → menu item button[aria-label="Go to user profile"] shows the email
 *   - #navbarLogoutButton
 *   - app-basket (basket view) · app-error-page (403 view)
 *
 * Auth facts observed on 2026-12-07 (local v20.5.0):
 *   - Login response: { authentication: { token: <RS256 JWT>, bid, umail } }
 *   - API auth: "Authorization: Bearer <token>"; /rest/user/whoami reads the `token` cookie instead.
 *   - Without a session: GET /api/Users, GET /rest/basket/1, POST /api/Products → 401
 *   - The JWT payload embeds the user's password hash (documented as a known gap below).
 *
 * Known dynamic / flaky regions:
 *   - Login redirect to /#/search is async – assert with toHaveURL, not immediate URL reads.
 *   - Challenge-solved notification cards (mat-card.accent-notification) may pop up after admin/demo logins.
 *   - Welcome dialog + cookie banner on first visit (pre-dismissed via cookies by the quietPage fixture).
 * -----------------------------------------------
 */
import { test, expect } from '../fixtures/security';

test.describe('Authentication & session handling', () => {
  test('API login with a freshly registered user returns a JWT and basket id', async ({ request, testUser }) => {
    const res = await request.post('/rest/user/login', { data: { email: testUser.email, password: testUser.password } });
    expect(res.status()).toBe(200);
    const { authentication } = await res.json();
    expect(authentication.token.split('.')).toHaveLength(3);
    expect(typeof authentication.bid).toBe('number');
    expect(authentication.umail).toBe(testUser.email);
  });

  test('wrong password and unknown user get the same generic 401 (no user enumeration)', async ({ request, testUser }) => {
    const wrongPw = await request.post('/rest/user/login', { data: { email: testUser.email, password: 'not-the-password' } });
    const unknown = await request.post('/rest/user/login', { data: { email: 'nobody@he-poc.local', password: 'x' } });
    expect(wrongPw.status()).toBe(401);
    expect(unknown.status()).toBe(401);
    expect(await wrongPw.text()).toBe('Invalid email or password.');
    expect(await unknown.text()).toBe(await wrongPw.text());
  });

  test('UI login shows the generic error, then logs in and exposes the user in the account menu', async ({ loginPage, quietPage, testUser }) => {
    await loginPage.open();
    const bad = await loginPage.login(testUser.email, 'wrong-password');
    expect(bad.status()).toBe(401);
    await expect(loginPage.error).toHaveText('Invalid email or password.');

    const ok = await loginPage.login(testUser.email, testUser.password);
    expect(ok.status()).toBe(200);
    await expect(quietPage).toHaveURL(/#\/search/);
    await loginPage.accountMenu.click();
    await expect(quietPage.getByRole('menuitem', { name: 'Go to user profile' })).toContainText(testUser.email);
  });

  for (const [method, path] of [
    ['GET', '/api/Users'],
    ['GET', '/rest/basket/1'],
    ['POST', '/api/Products'],
  ] as const) {
    test(`protected API ${method} ${path} returns 401 without a session`, async ({ request }) => {
      const res = await request.fetch(path, { method, data: method === 'POST' ? {} : undefined });
      expect(res.status()).toBe(401);
    });
  }

  test('protected API is reachable with a Bearer session, and whoami follows the token cookie', async ({ request, session, testUser }) => {
    const basket = await request.get(`/rest/basket/${session.bid}`, { headers: { Authorization: `Bearer ${session.token}` } });
    expect(basket.status()).toBe(200);

    const anon = await request.get('/rest/user/whoami', { headers: { Cookie: '' } });
    expect(await anon.json()).toEqual({ user: {} });
    const me = await request.get('/rest/user/whoami', { headers: { Cookie: `token=${session.token}` } });
    expect((await me.json()).user.email).toBe(testUser.email);
  });

  test('anonymous visitor is blocked from the /#/administration route', async ({ quietPage }) => {
    await quietPage.goto('/#/administration');
    await expect(quietPage.getByText('You are not allowed to access this page!')).toBeVisible();
    await expect(quietPage.locator('app-administration')).toHaveCount(0);
  });

  test('logged-in customer is also blocked from /#/administration', async ({ loginPage, quietPage, testUser }) => {
    await loginPage.open();
    await loginPage.login(testUser.email, testUser.password);
    await expect(quietPage).toHaveURL(/#\/search/);
    await quietPage.goto('/#/administration');
    await expect(quietPage.getByText('You are not allowed to access this page!')).toBeVisible();
  });

  test('anonymous /#/basket renders an empty anonymous basket and fetches no basket data', async ({ quietPage }) => {
    const basketCalls: number[] = [];
    quietPage.on('response', (r) => {
      if (/\/rest\/basket\//.test(r.url())) basketCalls.push(r.status());
    });
    await quietPage.goto('/#/basket');
    await expect(quietPage.locator('app-basket')).toContainText('Your Basket (anonymous)');
    await expect(quietPage.locator('app-basket')).toContainText('Total Price: 0');
    expect(basketCalls).toEqual([]);
  });

  test('secure expectation: JWT payload does not carry the password hash', async ({ session }) => {
    test.fail(true, 'Known gap in OWASP Juice Shop: JWT payload includes data.password (MD5 hash)');
    const payload = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url').toString('utf8'));
    expect(payload.data).not.toHaveProperty('password');
  });
});
