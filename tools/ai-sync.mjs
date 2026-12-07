/**
 * Single source of truth for AI assets lives in ai/. This script generates the tool-specific copies:
 *
 *   ai/skills/<n>/SKILL.md     -> .claude/skills/<n>/, .codex/guides/<n>/, .github/skills/<n>/
 *   ai/workflows/<n>.md        -> .claude/commands/<n>.md and skills in .agents/ and .github/
 *   ai/agents/<n>.md           -> .claude/agents/<n>.md, .codex/agents/<n>.toml, .github/agents/<n>.agent.md
 *
 *   npm run ai:sync      regenerate
 *   npm run ai:check     fail (exit 1) when generated files are out of date
 *   --harness <claude,codex,copilot>   optionally select one or more targets
 */
import console from 'node:console';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import YAML from 'yaml';

const skillDirectories = new Map([
  ['claude', '.claude/skills'],
  ['codex', '.codex/guides'],
  ['copilot', '.github/skills'],
]);

function parseOptions(args) {
  try {
    const { values } = parseArgs({
      args,
      options: {
        check: { type: 'boolean' },
        harness: { type: 'string', multiple: true },
      },
    });
    const harnesses = new Set(
      values.harness?.flatMap((value) => value.split(',').map((name) => name.trim())) ??
        skillDirectories.keys(),
    );
    for (const name of harnesses) {
      if (!skillDirectories.has(name)) throw new Error(`Invalid harness ${JSON.stringify(name)}.`);
    }
    return { check: values.check, harnesses };
  } catch (error) {
    console.error(`ai-sync: ${error.message}`);
    console.error('Usage: npm run ai:sync -- --harness <claude,codex,copilot>');
    process.exit(1);
  }
}

const root = process.cwd();
const { check, harnesses } = parseOptions(process.argv.slice(2));
const claude = harnesses.has('claude');
const codex = harnesses.has('codex');
const copilot = harnesses.has('copilot');

const out = new Map();

function split(md) {
  const m = md.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('missing front matter');
  return { front: YAML.parse(m[1]), body: m[2].replace(/^\n+/, '') };
}
const fm = (data) => `---\n${YAML.stringify(data, { lineWidth: 0 }).trimEnd()}\n---\n`;
const banner = (src) =>
  `<!-- GENERATED from ${src} by "npm run ai:sync". Edit the source, not this file. -->\n\n`;
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const list = (dir) =>
  fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir), { withFileTypes: true }) : [];

// ---- skills (copy whole folders, banner on SKILL.md) ----
function copyDir(srcDir, destDirs) {
  for (const e of list(srcDir)) {
    const rel = `${srcDir}/${e.name}`;
    if (e.isDirectory())
      copyDir(
        rel,
        destDirs.map((d) => `${d}/${e.name}`),
      );
    else {
      const content = rd(rel);
      if (e.name === 'SKILL.md') {
        const { front, body } = split(content);
        for (const d of destDirs) {
          const metadata = d.startsWith('.codex/guides/') ? front : { ...front, 'user-invocable': false };
          out.set(`${d}/${e.name}`, fm(metadata) + banner(rel) + body);
        }
      } else {
        for (const d of destDirs) out.set(`${d}/${e.name}`, content);
      }
    }
  }
}
const guides = [];
for (const s of list('ai/skills').filter((e) => e.isDirectory())) {
  if (codex) {
    const { front } = split(rd(`ai/skills/${s.name}/SKILL.md`));
    guides.push(`- [${s.name}](${s.name}/SKILL.md) — ${front.description}`);
  }
  copyDir(
    `ai/skills/${s.name}`,
    [...harnesses].map((name) => `${skillDirectories.get(name)}/${s.name}`),
  );
}
if (codex) {
  out.set(
    '.codex/guides/README.md',
    banner('ai/skills/') + '# Codex supporting guides\n\n' + guides.join('\n') + '\n',
  );
}

// ---- workflows -> Claude slash commands + Codex and Copilot skills ----
for (const e of list('ai/workflows').filter((f) => f.name.endsWith('.md'))) {
  const src = `ai/workflows/${e.name}`;
  const { front, body } = split(rd(src));
  const name = String(front.name);
  const description = String(front.description);
  const hint = front['argument-hint'] ? String(front['argument-hint']) : undefined;
  const explicitWorkflow = {
    description,
    ...(hint ? { 'argument-hint': hint } : {}),
    'disable-model-invocation': true,
  };

  if (claude) out.set(`.claude/commands/${name}.md`, fm(explicitWorkflow) + banner(src) + body);
  const skillBody = body.replace(/\$ARGUMENTS/g, 'the arguments the user typed after the skill name');
  if (codex) {
    out.set(
      `.agents/skills/${name}/SKILL.md`,
      fm({ name, description: `${description} Invoke explicitly with $${name}${hint ? ` ${hint}` : ''}.` }) +
        banner(src) +
        skillBody,
    );
    out.set(
      `.agents/skills/${name}/agents/openai.yaml`,
      `# GENERATED from ${src} by "npm run ai:sync".\n` +
        YAML.stringify({ policy: { allow_implicit_invocation: false } }),
    );
  }
  if (copilot)
    out.set(`.github/skills/${name}/SKILL.md`, fm({ name, ...explicitWorkflow }) + banner(src) + skillBody);
}

// ---- agents -> Claude, Codex, and Copilot custom agents ----
const copilotToolAliases = new Map([
  ['Read', 'read'],
  ['Glob', 'search'],
  ['Grep', 'search'],
  ['Write', 'edit'],
  ['Edit', 'edit'],
  ['Bash', 'execute'],
]);

function copilotTools(tools, source) {
  const mapped = new Set();
  for (const tool of tools
    .split(',')
    .map((tool) => tool.trim())
    .filter(Boolean)) {
    const mcpTool = /^mcp__([^_]+)__(.+)$/.exec(tool);
    const alias = mcpTool ? `${mcpTool[1]}/${mcpTool[2]}` : copilotToolAliases.get(tool);
    if (!alias) throw new Error(`${source}: no Copilot mapping for ${tool}`);
    mapped.add(alias);
  }
  return [...mapped];
}

for (const e of list('ai/agents').filter((f) => f.name.endsWith('.md'))) {
  const src = `ai/agents/${e.name}`;
  const { front, body } = split(rd(src));
  const name = String(front.name);
  const description = String(front.description);
  const tools = String(front.tools ?? '');
  const inheritTools = front.inherit_tools === true;
  if (inheritTools && tools) throw new Error(`${src}: choose inherit_tools or an explicit tools list`);

  if (copilot) {
    out.set(
      `.github/agents/${name}.agent.md`,
      fm({ name, description, ...(!inheritTools && { tools: copilotTools(tools, src) }) }) +
        banner(src) +
        body,
    );
  }
  if (claude) {
    out.set(
      `.claude/agents/${name}.md`,
      fm({ name, description, ...(tools ? { tools } : {}) }) + banner(src) + body,
    );
  }
  if (codex) {
    const sandbox = String(front.codex_sandbox ?? 'workspace-write');
    if (body.includes("'''")) throw new Error(`${src}: body must not contain ''' (TOML literal string)`);
    out.set(
      `.codex/agents/${name}.toml`,
      [
        `# GENERATED from ${src} by "npm run ai:sync". Edit the source, not this file.`,
        `name = ${JSON.stringify(name)}`,
        `description = ${JSON.stringify(description)}`,
        `sandbox_mode = ${JSON.stringify(sandbox)}`,
        `developer_instructions = '''`,
        body.trimEnd(),
        `'''`,
        '',
      ].join('\n'),
    );
  }
}

// ---- write or check ----
let drift = 0;
for (const [rel, content] of out) {
  const abs = path.join(root, rel);
  const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : undefined;
  if (current === content) continue;
  drift++;
  if (check) console.error(`out of date: ${rel}`);
  else {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
}

// Remove supporting skills generated in Codex's command directory by older versions.
let removed = 0;
const codexSkillDirs = codex ? list('.agents/skills').filter((entry) => entry.isDirectory()) : [];
for (const { name } of codexSkillDirs) {
  const dir = `.agents/skills/${name}`;
  const rel = `${dir}/SKILL.md`;
  if (out.has(rel) || !list(dir).some((entry) => entry.name === 'SKILL.md' && entry.isFile())) continue;
  if (!rd(rel).includes(banner(`ai/skills/${name}/SKILL.md`).trimEnd())) continue;
  drift++;
  if (check) console.error(`retired generated skill: ${rel}`);
  else {
    fs.unlinkSync(path.join(root, rel));
    if (!list(dir).length) fs.rmdirSync(path.join(root, dir));
    removed++;
  }
}
if (check) {
  if (drift) {
    const args = harnesses.size === skillDirectories.size ? '' : ` -- --harness ${[...harnesses].join(',')}`;
    console.error(`\n${drift} generated file(s) out of date. Run: npm run ai:sync${args}`);
    process.exit(1);
  }
  console.log(`AI assets in sync (${out.size} generated files).`);
} else {
  console.log(`Generated ${out.size} files (${drift - removed} updated, ${removed} retired).`);
}
