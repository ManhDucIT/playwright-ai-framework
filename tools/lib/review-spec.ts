import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import YAML from 'yaml';
import { parseSpec, type CanonicalSpec } from './spec';

// Prepare the entire selection before writing. Only replace the scalar, preserving
// custom YAML fields, inline comments, line endings and the original Markdown.
export function prepareReview(file: string, checked: CanonicalSpec) {
  const original = fs.readFileSync(file, 'utf8');
  if (checked.status !== 'draft' || !isDeepStrictEqual(parseSpec(original), checked)) {
    throw new Error(`Spec changed during preflight: ${file}`);
  }
  const front = /^(---\r?\n)([\s\S]*?)\r?\n---/.exec(original);
  if (!front) throw new Error(`Missing front matter in ${file}`);
  const document = YAML.parseDocument(front[2]);
  const status = document.get('status', true);
  const offset = front[1].length;
  let reviewed: string;
  if (status === undefined) {
    const newline = front[1].slice(3);
    reviewed = front[1] + 'status: reviewed' + newline + original.slice(offset);
  } else if (YAML.isScalar(status) && status.range) {
    const [start, end] = status.range;
    reviewed = original.slice(0, offset + start) + 'reviewed' + original.slice(offset + end);
  } else throw new Error(`Cannot safely change status in ${file}`);
  if (!isDeepStrictEqual(parseSpec(reviewed), { ...checked, status: 'reviewed' })) {
    throw new Error(`Review would change other fields in ${file}`);
  }
  return { file, original, reviewed };
}
