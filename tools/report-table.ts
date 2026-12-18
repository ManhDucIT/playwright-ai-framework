import { writeReportTable } from './lib/report-table';

try {
  writeReportTable(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
