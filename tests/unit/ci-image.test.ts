import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the browser image of CI', () => {
  it('has the version of Playwright that the tests use', () => {
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
    const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
    const image = workflow.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/)?.[1];
    expect(image).toBe(lock.packages['node_modules/@playwright/test'].version);
  });
});
