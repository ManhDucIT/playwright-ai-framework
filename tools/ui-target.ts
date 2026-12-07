import 'dotenv/config';
import { requireUiTarget } from '../src/core/ui-targets';

try {
  const sites = process.argv.slice(2);
  const targets = [...new Set(sites.length ? sites : ['default'])].map((site) => ({
    site,
    ...requireUiTarget(site),
  }));
  for (const { site, baseURL } of targets) console.log(`${site}\t${baseURL}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
