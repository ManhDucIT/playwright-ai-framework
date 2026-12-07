import fs from 'node:fs';
import path from 'node:path';
import { renderRunReport, type RunReport } from './lib/run-report';
import { ID_PATTERN } from './lib/spec';

function main(ids: string[]): void {
  if (!ids.length || ids.some((id) => !ID_PATTERN.test(id))) {
    throw new Error('Usage: npm run report:table -- <case ID> [<case ID> ...]');
  }
  const reports = [...new Set(ids)].map((id): RunReport => {
    const filename = path.join('reports', 'verification', id, 'runs.json');
    if (!fs.existsSync(filename)) throw new Error(`No verification data for ${id}: ${filename}`);
    const report = JSON.parse(fs.readFileSync(filename, 'utf8')) as RunReport;
    return { ...report, runs: report.runs.filter((run) => run.caseId === id) };
  });
  if (!reports.some(({ runs }) => runs.length)) throw new Error('No case runs to display.');
  const directory = 'reports';
  const output = path.join(directory, 'index.html');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(output, renderRunReport(reports, output));
  console.log(output);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
