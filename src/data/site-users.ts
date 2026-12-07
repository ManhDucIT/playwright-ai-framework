import 'dotenv/config';
import { requireUiTarget, siteEnvSuffix } from '../core/ui-targets';

export function siteCredentials(site: string, role = 'default'): { username: string; password: string } {
  requireUiTarget(site);
  const prefix = `UI_LOGIN_${siteEnvSuffix(site)}_${siteEnvSuffix(role)}`;
  const username = process.env[`${prefix}_USERNAME`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) {
    throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD for the ${site}/${role} test account.`);
  }
  return { username, password };
}
