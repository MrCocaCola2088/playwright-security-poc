import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { LoginPage, SearchPage } from '../pages';

export type TestUser = { email: string; password: string; id: number };
export type Session = { token: string; bid: number };

/** Cookies Juice Shop writes when a human dismisses the two first-visit overlays. */
export const OVERLAY_DISMISSED_COOKIES = [
  { name: 'welcomebanner_status', value: 'dismiss' },
  { name: 'cookieconsent_status', value: 'dismiss' },
  { name: 'language', value: 'en' },
];

/** Register a throw-away customer through the public API (POST /api/Users). */
export async function registerUser(request: APIRequestContext, tag: string): Promise<TestUser> {
  const email = `he-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@he-poc.local`;
  const password = 'He-Poc!2026-secure';
  const res = await request.post('/api/Users', {
    data: {
      email,
      password,
      passwordRepeat: password,
      securityQuestion: { id: 1 },
      securityAnswer: 'humanevolution',
    },
  });
  expect(res.status(), 'user registration').toBe(201);
  const body = await res.json();
  return { email, password, id: body.data.id };
}

export async function apiLogin(request: APIRequestContext, user: { email: string; password: string }): Promise<Session> {
  const res = await request.post('/rest/user/login', { data: { email: user.email, password: user.password } });
  expect(res.status(), 'API login').toBe(200);
  const { authentication } = await res.json();
  return { token: authentication.token, bid: authentication.bid };
}

type Fixtures = {
  testUser: TestUser;
  session: Session;
  loginPage: LoginPage;
  searchPage: SearchPage;
  /** Page with welcome banner + cookie consent pre-dismissed via cookies (stable for non-UI-flow tests). */
  quietPage: import('@playwright/test').Page;
};

export const test = base.extend<Fixtures>({
  testUser: async ({ request }, use, testInfo) => {
    await use(await registerUser(request, `w${testInfo.workerIndex}`));
  },
  session: async ({ request, testUser }, use) => {
    await use(await apiLogin(request, testUser));
  },
  quietPage: async ({ page, context, baseURL }, use) => {
    const url = new URL(baseURL!);
    await context.addCookies(OVERLAY_DISMISSED_COOKIES.map((c) => ({ ...c, domain: url.hostname, path: '/' })));
    await use(page);
  },
  loginPage: async ({ quietPage }, use) => {
    await use(new LoginPage(quietPage));
  },
  searchPage: async ({ quietPage }, use) => {
    await use(new SearchPage(quietPage));
  },
});

export { expect };
