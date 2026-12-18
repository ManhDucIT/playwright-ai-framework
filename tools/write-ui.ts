/** Write a complete, reviewed, single-page UI case from verified role and assertion mappings.
 * No executable snippets are accepted. Unsupported cases stay on the normal authoring path.
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { format } from 'prettier';
import { recordScriptWrite } from './lib/case-time';
import { scanTestIds } from './lib/coverage';
import { automationBlockers, ID_PATTERN, indexSpecs, testPathStem } from './lib/spec';

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/);
const role = z.enum([
  'button',
  'link',
  'heading',
  'status',
  'alert',
  'checkbox',
  'radio',
  'tab',
  'main',
  'dialog',
  'list',
  'listitem',
  'row',
  'cell',
  'textbox',
]);
const locator = z.union([z.tuple([role]), z.tuple([role, z.string().min(1)])]);
const assertion = z.union([
  z.tuple([key, z.enum(['visible', 'hidden', 'enabled', 'disabled', 'checked'])]),
  z.tuple([key, z.literal('text'), z.string().min(1)]),
]);
const mapping = z
  .object({
    page: key,
    path: z.string().regex(/^\/(?!\/)[\w./-]*$/),
    roles: z.record(key, locator),
    steps: z.array(z.object({ click: key.optional(), checks: z.array(assertion).min(1) }).strict()).min(1),
  })
  .strict();

const matchers = {
  visible: 'toBeVisible',
  hidden: 'toBeHidden',
  disabled: 'toBeDisabled',
  enabled: 'toBeEnabled',
  checked: 'toBeChecked',
  text: 'toHaveText',
};
const quote = (s: string) => JSON.stringify(s);
const pretty = (code: string) => format(code, { parser: 'typescript', singleQuote: true, printWidth: 110 });

export async function writeUi(id: string, input: unknown) {
  if (!ID_PATTERN.test(id)) throw new Error('Expected a case ID.');
  const item = indexSpecs('specs', new Set([id])).get(id);
  if (!item) throw new Error('Missing spec.');
  const { spec, file, content } = item;
  if (
    spec.status !== 'reviewed' ||
    spec.type !== 'ui' ||
    spec.ui_sites ||
    spec.automatable !== 'yes' ||
    automationBlockers(spec).length
  )
    throw new Error('Requires a reviewed, fully automatable default-site UI spec.');
  const parsed = mapping.safeParse(input);
  if (!parsed.success) throw new Error('Unsupported UI mapping. Use normal authoring.');
  const { page, roles, steps, path: route } = parsed.data;
  if (steps.length !== spec.steps.length || steps[0].click || steps.slice(1).some((s) => !s.click))
    throw new Error('Map the opening step and every subsequent click with its checks.');
  const guard = steps[0].checks.find(([, matcher]) => matcher === 'visible')?.[0];
  if (!guard) throw new Error('A verified visible element is required for the load guard.');
  if (['constructor', 'then', 'context', 'browser', 'request', 'playwright', 'baseURL'].includes(page))
    throw new Error('Reserved fixture name.');
  const name = page[0].toUpperCase() + page.slice(1) + 'Page';
  const pageFile = 'src/ui/pages/' + page.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + '.page.ts';
  const fixtures = 'src/fixtures/index.ts';
  const stem = testPathStem(file, spec);
  const testFile = stem + '.spec.ts';
  const original = fs.readFileSync(fixtures, 'utf8');
  if (
    scanTestIds('.', new Set([id])).has(id) ||
    [pageFile, testFile, stem + '.auth.spec.ts'].some((f) => fs.existsSync(f)) ||
    new RegExp(`\\b(?:${page}|${name})\\b`).test(original)
  )
    throw new Error('Existing implementation or fixture. Reuse it through normal authoring.');
  for (const f of [pageFile, fixtures, testFile]) {
    let dir = path.dirname(f);
    while (!fs.existsSync(dir)) dir = path.dirname(dir);
    if (fs.realpathSync(dir) !== path.resolve(dir) || (fs.existsSync(f) && fs.lstatSync(f).isSymbolicLink()))
      throw new Error('Use real project paths.');
  }
  const fields = Object.entries(roles).map(([field, [kind, label]]) => {
    if (['path', 'page', 'constructor', 'open', 'expectLoaded'].includes(field) || field.startsWith('click'))
      throw new Error('Reserved page member.');
    return `readonly ${field} = this.page.getByRole('${kind}'${label ? ', { name: ' + quote(label) + ', exact: true }' : ''});`;
  });
  const actions = new Set<string>();
  const blocks = steps.map(({ click, checks }, i) => {
    const manual = spec.steps[i];
    let action = 'open';
    if (click) {
      if (!Object.hasOwn(roles, click)) throw new Error('Unknown click target.');
      action = 'click' + click[0].toUpperCase() + click.slice(1);
      actions.add(`async ${action}(){ await this.${click}.click(); }`);
    }
    const assertions = checks.map(([field, matcher, value]) => {
      if (!Object.hasOwn(roles, field)) throw new Error('Unknown check target.');
      if (value && !manual.expected.includes(value))
        throw new Error(`Step ${i + 1} text must come from its expected result.`);
      return `await expect(${page}.${field}).${matchers[matcher]}(${value ? quote(value) : ''});`;
    });
    // A step may contain several literal expectations. Do not silently drop
    // one just because the step already has a different assertion.
    for (const [, literal] of manual.expected.matchAll(/"([^"\n]+)"/g)) {
      const covered = checks.some(([field, matcher, value]) =>
        matcher === 'text' ? value === literal : roles[field][1] === literal,
      );
      if (!covered) throw new Error(`Step ${i + 1} has an unmapped quoted expectation.`);
    }
    const shot = i === steps.length - 1 ? (i ? 'After' : 'Verified') : i === 0 ? 'Before' : undefined;
    return `await test.step(${quote(manual.action)}, async () => {
      await ${page}.${action}();
      ${assertions.join('\n')}
      ${shot ? "await screenshotEvidence('" + shot + "');" : ''}
    });`;
  });
  const pageCode = await pretty(`import {expect} from '@playwright/test';
    import {BasePage} from './base.page';

    export class ${name} extends BasePage {
      readonly path = ${quote(route)};
      ${fields.join('\n')}
      async expectLoaded(){await expect(this.${guard}).toBeVisible();}
      ${[...actions].join('\n')}
    }`);
  const relative = path.relative(path.dirname(testFile), 'src/fixtures').split(path.sep).join('/');
  const tags = [...new Set([...spec.tags.map((tag) => tag.replace(/^@/, '')), 'ui'])];
  const testCode = await pretty(`import {test,expect,meta} from ${quote(relative)};

    test(${quote('[' + id + '] ' + spec.title)},meta(${[id, ...tags].map(quote).join(',')}),async({${page},screenshotEvidence})=>{
      ${blocks.join('\n\n')}
    });`);
  const typeAnchor = 'interface FrameworkFixtures {';
  const fixtureAnchor = 'export const test = base.extend<FrameworkFixtures>({';
  if ([typeAnchor, fixtureAnchor].some((anchor) => original.split(anchor).length !== 2))
    throw new Error('Custom fixture wiring requires normal authoring.');
  const fixtureCode =
    `import { ${name} } from '../ui/pages/${path.basename(pageFile, '.ts')}';\n` +
    original
      .replace(typeAnchor, typeAnchor + `\n  ${page}: ${name};`)
      .replace(
        fixtureAnchor,
        fixtureAnchor + `\n  ${page}: async ({ page }, use) => use(new ${name}(page)),`,
      );
  if (fs.readFileSync(file, 'utf8') !== content || fs.readFileSync(fixtures, 'utf8') !== original)
    throw new Error('Inputs changed. Recheck before writing.');
  fs.mkdirSync(path.dirname(testFile), { recursive: true });
  fs.writeFileSync(pageFile, pageCode, { flag: 'wx' });
  try {
    fs.writeFileSync(fixtures, fixtureCode);
    fs.writeFileSync(testFile, testCode, { flag: 'wx' });
  } catch (error) {
    if (fs.readFileSync(fixtures, 'utf8') === fixtureCode) fs.writeFileSync(fixtures, original);
    if (fs.readFileSync(pageFile, 'utf8') === pageCode) fs.unlinkSync(pageFile);
    throw error;
  }
  recordScriptWrite(id, testFile);
  return { pageFile, fixtures, testFile };
}

if (require.main === module) {
  Promise.resolve()
    .then(() => writeUi(process.argv[2], JSON.parse(fs.readFileSync(0, 'utf8'))))
    .then((files) => console.log(files))
    .catch((error: Error) => {
      console.error(error instanceof SyntaxError ? 'Invalid mapping JSON.' : error.message);
      process.exitCode = 1;
    });
}
