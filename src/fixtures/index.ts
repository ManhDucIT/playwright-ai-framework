import { existsSync } from 'node:fs';
import {
  test as base,
  expect,
  type APIRequestContext,
  type APIResponse,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { requireBaseUrl } from '../core/env';
import { requireUiTarget, siteAuthStatePath } from '../core/ui-targets';
import { siteContexts } from './site-session';

export { siteCredentials } from '../data/site-users';
export { saveSiteSession } from './site-session';

export const ANONYMOUS = { cookies: [], origins: [] };

interface Evidence {
  json(name: string, data: Record<string, unknown>): Promise<void>;
  apiResponse(
    name: string,
    response: Pick<APIResponse, 'status'>,
    fields?: Record<string, unknown>,
  ): Promise<void>;
}

interface FrameworkFixtures {
  apiRequest: APIRequestContext;
  evidence: Evidence;
  screenshotEvidence: (name: string, target?: Locator | Page) => Promise<void>;
  uiSites: string[];
  sitePage: (site: string, options?: { role?: string }) => Promise<Page>;
  validateTargets: void;
}

/** Extend this test with application-specific page, client and data fixtures. */
export const test = base.extend<FrameworkFixtures>({
  uiSites: [[], { option: true }],
  sitePage: async ({ browser, uiSites, video }, use, testInfo) => {
    const contexts: { context: BrowserContext; site: string; pages: Page[] }[] = [];
    const videoMode = typeof video === 'string' ? video : video.mode;
    const recordVideo =
      videoMode === 'on' ||
      videoMode === 'retain-on-failure' ||
      (videoMode === 'on-first-retry' && testInfo.retry === 1);

    try {
      await use(async (site, options) => {
        if (!uiSites.includes(site)) {
          throw new Error(`Declare "${site}" in test.use({ uiSites: [...] }) before opening it.`);
        }
        const target = requireUiTarget(site);
        const role = options?.role;
        const storageState = role === undefined ? ANONYMOUS : siteAuthStatePath(site, role, target);
        if (typeof storageState === 'string' && !existsSync(storageState)) {
          throw new Error(
            `Missing session for ${site}/${role}. Run npm run auth:prepare -- tests/setup/${site}.setup.ts.`,
          );
        }
        const context = await browser.newContext({
          baseURL: target.baseURL,
          storageState,
          recordVideo: recordVideo
            ? {
                dir: testInfo.outputPath('site-video', `${site}-${contexts.length + 1}`),
                size: typeof video === 'object' ? video.size : undefined,
              }
            : undefined,
        });
        siteContexts.set(context, { site, target });
        const pages: Page[] = [];
        contexts.push({ context, site, pages });
        context.on('page', (page) => pages.push(page));
        return await context.newPage();
      });
    } finally {
      await Promise.all(
        contexts.map(async ({ context, site, pages }) => {
          await context.close();
          const keepVideo =
            recordVideo && (videoMode !== 'retain-on-failure' || testInfo.status !== testInfo.expectedStatus);
          for (const page of pages) {
            const recording = page.video();
            if (!recording) continue;
            if (keepVideo)
              await testInfo.attach(`video · ${site}`, {
                path: await recording.path(),
                contentType: 'video/webm',
              });
            else await recording.delete();
          }
        }),
      );
    }
  },
  evidence: async ({}, use, testInfo) => {
    const json: Evidence['json'] = (name, data) =>
      testInfo.attach(name, { body: JSON.stringify(data, null, 2), contentType: 'application/json' });

    await use({
      json,
      apiResponse: (name, response, fields) => json(name, { status: response.status(), fields }),
    });
  },
  screenshotEvidence: async ({ page }, use, testInfo) => {
    await use(async (name, target) => {
      const screenshotPage = target && 'page' in target ? target.page() : (target ?? page);
      const body = await screenshotPage.screenshot({ fullPage: false });
      await testInfo.attach(name, { body, contentType: 'image/png' });
    });
  },
  validateTargets: [
    async ({ uiSites }, use, testInfo) => {
      const { usesUi, usesApi, missingAuthSetup } = testInfo.project.metadata;
      if (uiSites.length) uiSites.forEach(requireUiTarget);
      else if (usesUi === true) requireBaseUrl('UI_BASE_URL');
      if (usesApi === true) requireBaseUrl('API_BASE_URL');
      if (missingAuthSetup === true) {
        throw new Error('Missing auth setup. Add the application login in tests/setup/*.setup.ts.');
      }
      await use();
    },
    { auto: true, box: true },
  ],
  apiRequest: async ({ playwright }, use) => {
    const request = await playwright.request.newContext({ baseURL: requireBaseUrl('API_BASE_URL') });
    try {
      await use(request);
    } finally {
      await request.dispose();
    }
  },
});

export { expect };
export { meta } from '../core/meta';
