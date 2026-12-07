import { type Page, type Locator } from '@playwright/test';
import { BasePage } from './BasePage';

/** /#/search?q=... – product grid + the echoed search term in #searchValue. */
export class SearchPage extends BasePage {
  readonly searchValue: Locator;
  readonly resultHeading: Locator;
  readonly productCards: Locator;
  readonly addToBasket: Locator;
  readonly noResults: Locator;

  constructor(page: Page) {
    super(page);
    this.searchValue = page.locator('#searchValue');
    this.resultHeading = page.locator('#search-result-heading');
    this.productCards = page.locator('mat-card.mat-card');
    this.addToBasket = page.getByRole('button', { name: 'Add to Basket' });
    this.noResults = page.getByText('No results found');
  }

  async search(term: string) {
    await this.goto(`/#/search?q=${encodeURIComponent(term)}`);
  }
}
