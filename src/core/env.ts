import 'dotenv/config';
import { z } from 'zod';
import { uiBaseUrl } from './ui-targets';

const positiveInt = z.coerce.number().int().positive().optional();
const appUrl = z
  .string()
  .url()
  .regex(/^https?:\/\//i, 'Use an HTTP or HTTPS URL')
  .optional();

const schema = z.object({
  UI_BASE_URL: uiBaseUrl.optional(),
  API_BASE_URL: appUrl,
  UI_TEST_ID_ATTRIBUTE: z.string().trim().min(1).optional(),
  UI_LOGIN_USERNAME: z.string().optional(),
  UI_LOGIN_PASSWORD: z.string().optional(),
  PLAYWRIGHT_EVIDENCE: z.enum(['failures', 'full']).default('failures'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  CROSS_BROWSER: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  TESTRAIL_URL: z.string().url().optional(),
  TESTRAIL_EMAIL: z.string().optional(),
  TESTRAIL_API_KEY: z.string().optional(),
  TESTRAIL_PROJECT_ID: positiveInt,
  TESTRAIL_SUITE_ID: positiveInt,
  TESTRAIL_RUN_ID: positiveInt,
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  // Empty values in .env ("KEY=") are treated as "not set".
  const cleaned = Object.fromEntries(
    Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ''),
  );
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration (check your .env):\n${details}`);
  }
  return parsed.data;
}

export const env: Env = load();

export function requireBaseUrl(key: 'UI_BASE_URL' | 'API_BASE_URL'): string {
  const url = env[key];
  if (!url) throw new Error(`Missing ${key}. Set it in .env or the environment for the selected test suite.`);
  return url;
}

export interface TestRailEnv {
  url: string;
  email: string;
  apiKey: string;
}

/** Returns TestRail credentials or throws a helpful error. Only called by tools/ scripts. */
export function requireTestRail(e: Env = env): TestRailEnv {
  const missing = (['TESTRAIL_URL', 'TESTRAIL_EMAIL', 'TESTRAIL_API_KEY'] as const).filter((k) => !e[k]);
  if (missing.length > 0) {
    throw new Error(
      `Missing TestRail configuration: ${missing.join(', ')}. Set them in .env (see .env.example).`,
    );
  }
  return {
    url: e.TESTRAIL_URL as string,
    email: e.TESTRAIL_EMAIL as string,
    apiKey: e.TESTRAIL_API_KEY as string,
  };
}
