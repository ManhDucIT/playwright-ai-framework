import { createHash } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';

export const siteKey = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'Use a lowercase key, for example customer-portal');

export function siteEnvSuffix(name: string): string {
  return siteKey.parse(name).toUpperCase().replaceAll('-', '_');
}

export const uiBaseUrl = z
  .string()
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash
    );
  }, 'Use an HTTP(S) URL without credentials, query parameters or a fragment')
  .transform((value) => new URL(value).href);

export interface UiTarget {
  baseURL: string;
}

export function requireUiTarget(name: string): UiTarget {
  const key = name === 'default' ? 'UI_BASE_URL' : `UI_BASE_URL_${siteEnvSuffix(name)}`;
  const value = process.env[key]?.trim();
  if (!value)
    throw new Error(`Missing ${key}. Set the URL for the "${name}" site in .env or the environment.`);
  const result = uiBaseUrl.safeParse(value);
  if (!result.success)
    throw new Error(
      `Invalid ${key}. Use an HTTP(S) URL without credentials, query parameters or a fragment.`,
    );
  return { baseURL: result.data };
}

export function siteAuthStatePath(site: string, role = 'default', target = requireUiTarget(site)): string {
  const version = createHash('sha256').update(target.baseURL).digest('hex').slice(0, 16);
  return path.join('.auth', siteKey.parse(site), version, `${siteKey.parse(role)}.json`);
}
