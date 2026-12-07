import type { Page } from '@playwright/test';

/**
 * Base for every page object.
 * RULES: locators live ONLY in page objects/components. Assertions are limited to `expect*Loaded()` state guards.
 */
export abstract class BasePage {
  abstract readonly path: string;

  constructor(protected readonly page: Page) {}

  abstract expectLoaded(): Promise<void>;

  async open(): Promise<void> {
    await this.page.goto(this.path);
    await this.expectLoaded();
  }
}
