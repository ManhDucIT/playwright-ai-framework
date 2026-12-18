import fs from 'node:fs';
import path from 'node:path';
import { renderRunReport, type RunReport } from './run-report';
import { ID_PATTERN } from './spec';

export function writeReportTable(ids: string[]): void {
  if (!ids.length || ids.some((id) => !ID_PATTERN.test(id))) {
    throw new Error('Usage: npm run report:table -- <case ID> [<case ID> ...]');
  }
  const reports = [...new Set(ids)].map((id): RunReport => {
    const filename = path.join('reports', 'verification', id, 'runs.json');
    if (!fs.existsSync(filename)) throw new Error(`No verification data for ${id}: ${filename}`);
    const report = JSON.parse(fs.readFileSync(filename, 'utf8')) as RunReport;
    return { ...report, runs: report.runs.filter((run) => run.caseId === id) };
  });
  publishReports(reports);
}

export function publishReports(reports: RunReport[]): void {
  if (!reports.some(({ runs }) => runs.length)) throw new Error('No case runs to display.');
  const directory = 'reports';
  const output = path.join(directory, 'index.html');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(output, renderRunReport(reports, output));
  console.log(output);
}
