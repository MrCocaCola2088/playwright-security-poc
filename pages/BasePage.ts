import { type Page, type Locator, expect } from '@playwright/test';

/**
 * Shared shell of the Juice Shop Angular SPA (hash routing: /#/...).
 * Knows how to get rid of the two first-visit overlays that block clicks.
 */
export class BasePage {
  readonly page: Page;
  readonly welcomeDialog: Locator;
  readonly closeWelcomeBanner: Locator;
  readonly cookieBanner: Locator;
  readonly dismissCookie: Locator;
  readonly accountMenu: Locator;
  readonly logoutButton: Locator;
  readonly basketButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.welcomeDialog = page.locator('mat-dialog-container');
    this.closeWelcomeBanner = page.getByRole('button', { name: 'Close Welcome Banner' });
    this.cookieBanner = page.locator('.cc-window[aria-label="cookieconsent"]');
    this.dismissCookie = page.getByRole('button', { name: 'dismiss cookie message' });
    this.accountMenu = page.locator('#navbarAccount');
    this.logoutButton = page.locator('#navbarLogoutButton');
    this.basketButton = page.getByRole('button', { name: 'Show the shopping cart' });
  }

  async goto(hashRoute = '/#/') {
    return this.page.goto(hashRoute);
  }

  /** Dismiss the welcome dialog + cookie consent through the real UI (first visit). */
  async dismissOverlays() {
    await this.closeWelcomeBanner.click();
    await expect(this.welcomeDialog).toHaveCount(0);
    await this.dismissCookie.click();
    await expect(this.cookieBanner).toHaveClass(/cc-invisible/);
  }

  async logout() {
    await this.accountMenu.click();
    await this.logoutButton.click();
  }
}
