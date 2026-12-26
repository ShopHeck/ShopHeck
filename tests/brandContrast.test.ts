import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// White labels on orange buttons have to clear WCAG AA (4.5:1). The vivid brand
// flame does not (3.06:1), so solid fills use the darker steps of the ramp.

const root = join(__dirname, '..');
const config = readFileSync(join(root, 'tailwind.config.js'), 'utf8');

function brandHex(step: number): string {
  const ramp = config.slice(config.indexOf('brand: {'));
  const match = ramp.match(new RegExp(`\\b${step}: '#([0-9A-Fa-f]{6})'`));
  if (!match) throw new Error(`brand-${step} is not a literal hex`);
  return match[1];
}

function contrastWithWhite(hex: string): number {
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.(tsx?|css)$/.test(e.name) ? [path] : [];
  });
}

describe('orange button contrast', () => {
  it.each([600, 700])('white text on brand-%i clears WCAG AA', step => {
    expect(contrastWithWhite(brandHex(step))).toBeGreaterThanOrEqual(4.5);
  });

  it('never puts white text on the vivid flame, at rest or on hover', () => {
    // Solid fills only: `bg-brand-500/20` tints sit under coloured text.
    const vividFill = /bg-(brand-[45]00|accent-flame)(?![\w/-])/;
    const offenders = sources(join(root, 'src')).flatMap(path =>
      readFileSync(path, 'utf8')
        .split('\n')
        .filter(line => vividFill.test(line) && /\btext-white\b/.test(line))
        .map(line => `${path}: ${line.trim()}`));
    expect(offenders).toEqual([]);
  });
});
