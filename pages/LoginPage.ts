import { type Page, type Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/** /#/login – reached via #navbarAccount → #navbarLoginButton. */
export class LoginPage extends BasePage {
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly rememberMe: Locator;
  readonly error: Locator;
  readonly navbarLoginButton: Locator;

  constructor(page: Page) {
    super(page);
    this.email = page.locator('#email');
    this.password = page.locator('#password');
    this.submit = page.locator('#loginButton');
    this.rememberMe = page.locator('#rememberMe');
    this.error = page.locator('.error');
    this.navbarLoginButton = page.locator('#navbarLoginButton');
  }

  async open() {
    await this.goto('/#/login');
  }

  /** Main navigation path used by humans: Account menu → Login. */
  async openViaAccountMenu() {
    await this.accountMenu.click();
    await this.navbarLoginButton.click();
  }

  /** Submits the form and returns the /rest/user/login response. */
  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
    const [response] = await Promise.all([
      this.page.waitForResponse((r) => r.url().endsWith('/rest/user/login') && r.request().method() === 'POST'),
      this.submit.click(),
    ]);
    return response;
  }
}
