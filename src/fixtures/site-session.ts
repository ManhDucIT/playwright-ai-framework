import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { requireUiTarget, siteAuthStatePath, type UiTarget } from '../core/ui-targets';

export const siteContexts = new WeakMap<BrowserContext, { site: string; target: UiTarget }>();

export async function saveSiteSession(page: Page, site: string, role = 'default'): Promise<string> {
  const context = page.context();
  const active = siteContexts.get(context);
  const target = requireUiTarget(site);
  if (active?.site !== site || active.target.baseURL !== target.baseURL) {
    throw new Error(
      `Open a fresh page with sitePage("${site}") for the current configured target before saving its session.`,
    );
  }
  if (new URL(page.url()).origin !== new URL(target.baseURL).origin) {
    throw new Error(`Finish login on the configured ${site} origin before saving its session.`);
  }
  const file = siteAuthStatePath(site, role, target);
  const temporary = `${file}.${randomUUID()}.tmp`;
  await mkdir(path.dirname(file), { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify(await context.storageState()), {
      mode: 0o600,
      flag: 'wx',
    });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
  return file;
}
