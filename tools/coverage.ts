/** Manual-case vs automated-test coverage matrix -> reports/coverage.md */
import fs from 'node:fs';
import { buildCoverage, renderCoverage } from './lib/coverage';

const report = buildCoverage(process.cwd());
const md = renderCoverage(report);
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/coverage.md', md);
console.log(md);
console.log('Written to reports/coverage.md');
