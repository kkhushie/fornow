#!/usr/bin/env node
/**
 * Checks every `path/to/file.js:123` citation in the root .md files:
 * the file must exist and the line must exist and not be blank.
 * Run: node scripts/check-citations.mjs        (add --show to print each cited line)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = ['README.md', 'UBIQUITOUS_LANGUAGE.md', 'DESIGN.md', 'TESTING.md'];
const show = process.argv.includes('--show');
const re = /((?:server|client)\/[\w./-]+\.(?:js|jsx|mjs)):(\d+)/g;
let count = 0;
let failed = 0;

for (const doc of docs) {
  const file = path.join(root, doc);
  if (!fs.existsSync(file)) continue;
  for (const [, rel, lineStr] of fs.readFileSync(file, 'utf8').matchAll(re)) {
    count += 1;
    const target = path.join(root, rel);
    const n = Number(lineStr);
    if (!fs.existsSync(target)) {
      console.error(`✗ ${doc}: ${rel}:${n} — file not found`);
      failed += 1;
      continue;
    }
    const line = fs.readFileSync(target, 'utf8').split('\n')[n - 1];
    if (line === undefined || !line.trim()) {
      console.error(`✗ ${doc}: ${rel}:${n} — line ${line === undefined ? 'does not exist' : 'is blank'}`);
      failed += 1;
    } else if (show) {
      console.log(`${doc.padEnd(24)} ${rel}:${n}\n    ${line.trim()}`);
    }
  }
}
console.log(`${count} citations checked, ${failed} broken.`);
process.exit(failed ? 1 : 0);
