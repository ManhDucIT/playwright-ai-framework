import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { Reporter, TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import { renderRunReport, type ReportStep, type RunReport } from './lib/run-report';
import { ID_PATTERN } from './lib/spec';

function recordStep(step: TestStep): ReportStep {
  return {
    title: step.title,
    category: step.category,
    duration: step.duration,
    error: step.error?.message ? stripVTControlCharacters(step.error.message) : undefined,
    steps: step.steps.map(recordStep),
  };
}

export default class RunReporter implements Reporter {
  private readonly directory = path.resolve(process.env.PLAYWRIGHT_RUN_REPORT_DIR || 'reports');
  private readonly report: RunReport = { runs: [] };

  onTestEnd(test: TestCase, result: TestResult): void {
    const file = path.relative(path.resolve('tests'), test.location.file).split(path.sep).join('/');
    if (!/^(ui|api|e2e)\//.test(file)) return;
    const prefix = /^\[([^\]]+)\]\s*/.exec(test.title);
    const caseId = prefix && ID_PATTERN.test(prefix[1]) ? prefix[1] : '';
    const resultIndex = test.results.indexOf(result);
    const attachments = result.attachments.flatMap((attachment, index) => {
      const { name, contentType, body } = attachment;
      let file = attachment.path;
      if (body && !file) {
        const directory = path.join(this.directory, 'run-attachments');
        fs.mkdirSync(directory, { recursive: true });
        const extension =
          contentType
            .split(';')[0]
            .split('/')[1]
            ?.match(/^[a-z0-9]+$/i)?.[0] ?? 'bin';
        file = path.join(directory, `${test.id}-${resultIndex}-${index}.${extension}`);
        fs.writeFileSync(file, body);
      }
      if (!file) return [];
      const preview =
        body && contentType.startsWith('application/json') && body.length <= 64 * 1024
          ? body.toString('utf8')
          : undefined;
      return [{ name, contentType, file: path.resolve(file), preview }];
    });
    this.report.runs.push({
      caseId,
      title: caseId && prefix ? test.title.slice(prefix[0].length) : test.title,
      file,
      project: test.parent.project()?.name ?? '',
      testId: test.id,
      repeat: test.repeatEachIndex,
      retry: result.retry,
      resultIndex,
      status: result.status,
      start: result.startTime.toISOString(),
      duration: result.duration,
      tags: test.tags,
      steps: result.steps.map(recordStep),
      errors: result.errors
        .map((error) => stripVTControlCharacters(error.message ?? error.value ?? ''))
        .filter(Boolean),
      attachments,
    });
  }

  onEnd(): void {
    if (!this.report.runs.length && !process.env.PLAYWRIGHT_RUN_REPORT_DIR) return;
    fs.mkdirSync(this.directory, { recursive: true });
    fs.writeFileSync(path.join(this.directory, 'runs.json'), JSON.stringify(this.report));
    if (!this.report.runs.length || process.env.PLAYWRIGHT_RUN_REPORT_DIR) return;
    const output = path.join(this.directory, 'index.html');
    fs.writeFileSync(output, renderRunReport([this.report], output));
  }
}
