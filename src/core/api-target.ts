import { z } from 'zod';

export const apiBaseUrl = z
  .string()
  .url()
  .regex(/^https?:\/\//i, 'Use an HTTP or HTTPS URL');

// Scope analysis must not depend on unrelated environment or TestRail settings.
export function requireApiTarget(): string {
  const url = process.env.API_BASE_URL;
  if (!url) throw new Error('Missing API_BASE_URL. Set it in .env or the environment.');
  const result = apiBaseUrl.safeParse(url);
  if (!result.success) throw new Error('Invalid API_BASE_URL. Use an HTTP or HTTPS URL.');
  return result.data;
}
