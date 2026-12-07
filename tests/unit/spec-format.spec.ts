import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { parseSpec, renderSpec, slugify, writeSpec, type CanonicalSpec } from '../../tools/lib/spec';

const spec: CanonicalSpec = {
  id: 'C1234',
  source: 'testrail',
  title: 'Pipes | in titles',
  type: 'ui',
  priority: 'high',
  tags: ['smoke'],
  automatable: 'yes',
  status: 'reviewed',
  open_questions: [],
  preconditions: ['User exists'],
  steps: [
    { action: 'Enter a | b', expected: 'Line one\nLine two' },
    { action: 'Click save', expected: 'Saved' },
  ],
  notes: ['note'],
};

test.describe('canonical spec format', () => {
  test('render -> parse round-trips (including pipes and newlines)', () => {
    expect(parseSpec(renderSpec(spec))).toEqual(spec);
  });

  test('rejects invalid ids', () => {
    const md = renderSpec({ ...spec, id: 'C1234' }).replace('id: C1234', 'id: not valid');
    expect(() => parseSpec(md)).toThrow(/id must look like/);
  });

  test('slugify', () => {
    expect(slugify('Login: valid  credentials!')).toBe('login-valid-credentials');
  });

  test('writes a readable filename for Vietnamese titles', ({}, testInfo) => {
    const title = 'Đăng nhập thành công bằng tài khoản demo';
    const { file } = writeSpec(testInfo.outputPath('specs'), { ...spec, title });

    expect(path.basename(file)).toBe('C1234-dang-nhap-thanh-cong-bang-tai-khoan-demo.md');
    expect(parseSpec(fs.readFileSync(file, 'utf8')).title).toBe(title);
  });
});
