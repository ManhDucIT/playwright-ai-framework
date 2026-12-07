import type { APIResponse } from '@playwright/test';
import type { ZodType } from 'zod';

/** Validates a response body against a zod schema; the error message includes status + body for fast triage. */
export async function parseBody<T>(response: APIResponse, schema: ZodType<T>): Promise<T> {
  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Response from ${response.url()} is not JSON (status ${response.status()}): ${text.slice(0, 300)}`,
    );
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new Error(
      `Contract violation at ${response.url()} (status ${response.status()}):\n${result.error.message}\nBody: ${text.slice(0, 500)}`,
    );
  }
  return result.data;
}
