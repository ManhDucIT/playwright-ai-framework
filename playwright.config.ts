import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices, type Project } from '@playwright/test';
import { env } from './src/core/env';

const isCI = !!process.env.CI;
const fullEvidence = env.PLAYWRIGHT_EVIDENCE === 'full';
const authenticatedSpecs = /\.auth\.spec\.ts$/;
const setupSpecs = /\.setup\.ts$/;

// Playwright configures reporters for the whole run, so check the explicit project selection.
function selectsOnlySupportProjects(args: string[]): boolean {
  const projects: string[] = [];
  let readingProjects = false;

  for (const arg of args) {
    if (arg === '--') break;
    if (arg === '--project') {
      readingProjects = true;
    } else if (arg.startsWith('--project=')) {
      projects.push(arg.slice('--project='.length));
      readingProjects = false;
    } else if (arg.startsWith('-')) {
      readingProjects = false;
    } else if (readingProjects) {
      projects.push(arg);
    }
  }

  return (
    projects.length > 0 && projects.every((project) => ['unit', 'setup'].includes(project.toLowerCase()))
  );
}

function hasSpecFiles(testDir: string, pattern: RegExp): boolean {
  const dir = path.resolve(__dirname, testDir);
  return (
    existsSync(dir) &&
    readdirSync(dir, { recursive: true, withFileTypes: true }).some(
      (file) => file.isFile() && pattern.test(file.name),
    )
  );
}

const hasSetup = hasSpecFiles('./tests/setup', setupSpecs);

function browserProjects(
  name: string,
  testDir: string,
  device: NonNullable<Project['use']>,
  usesApi = false,
): Project[] {
  const settings: Project = {
    testDir,
    metadata: { usesUi: true, usesApi },
    use: { ...device, baseURL: env.UI_BASE_URL },
  };
  // Playwright adds dependencies of selected projects even when a project discovers no tests.
  const hasAuthCases = hasSpecFiles(testDir, authenticatedSpecs);

  return [
    { ...settings, name, testIgnore: authenticatedSpecs },
    {
      ...settings,
      name: `${name}-auth`,
      testMatch: authenticatedSpecs,
      dependencies: hasAuthCases && hasSetup ? ['setup'] : [],
      metadata: { ...settings.metadata, missingAuthSetup: !hasSetup },
    },
  ];
}

const crossBrowser = env.CROSS_BROWSER
  ? [
      ...browserProjects('ui-firefox', './tests/ui', devices['Desktop Firefox']),
      ...browserProjects('ui-webkit', './tests/ui', devices['Desktop Safari']),
    ]
  : [];

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  reporter: selectsOnlySupportProjects(process.argv.slice(2))
    ? 'list'
    : [
        ['list'],
        ['junit', { outputFile: 'reports/junit.xml' }],
        ['json', { outputFile: 'reports/results.json' }],
        ['./tools/run-reporter.ts'],
      ],
  use: {
    testIdAttribute: env.UI_TEST_ID_ATTRIBUTE ?? 'data-testid',
    trace: fullEvidence ? 'on' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: fullEvidence ? 'on' : 'retain-on-failure',
  },
  projects: [
    { name: 'unit', testDir: './tests/unit', outputDir: './test-results/unit' },
    {
      name: 'setup',
      testDir: './tests/setup',
      testMatch: setupSpecs,
      metadata: { usesUi: true },
      use: {
        ...devices['Desktop Chrome'],
        baseURL: env.UI_BASE_URL,
        trace: 'off',
        screenshot: 'off',
        video: 'off',
      },
    },
    {
      name: 'api',
      testDir: './tests/api',
      metadata: { usesApi: true },
      use: { baseURL: env.API_BASE_URL },
    },
    ...browserProjects('ui-chromium', './tests/ui', devices['Desktop Chrome']),
    ...crossBrowser,
    ...browserProjects('e2e', './tests/e2e', devices['Desktop Chrome'], true),
  ],
});
