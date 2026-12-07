@AGENTS.md

## Claude Code specifics

- Slash commands live in `.claude/commands/`. Use `/automate`, `/explore`, or `/analyze` to start the corresponding workflow.
- Sub-agents live in `.claude/agents/`; delegate to them as each workflow instructs (`ui-explorer`, `automation-engineer`, `code-reviewer`, `healer`, ...). Keep each agent's task narrow.
- The Playwright MCP server is configured in `.mcp.json` (approve it on first use). Use it for live UI exploration.
- Skills in `.claude/skills/` load on demand; read the relevant ones before writing code.
