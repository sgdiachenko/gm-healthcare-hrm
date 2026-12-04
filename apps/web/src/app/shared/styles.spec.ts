/* Layout rules key only to widths 600, 1024 and 1280 and the height 700 (SPEC-02-AC-51, SPEC-03-AC-66). */
interface Files {
  readdirSync(path: string, options: { recursive: true }): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
}
const node = (globalThis as unknown as { process: { getBuiltinModule(name: string): Files; cwd(): string } }).process;
const fs = node.getBuiltinModule('node:fs');

const ALLOWED = new Set(['max-width:599.98', 'min-width:600', 'max-width:1023.98', 'min-width:1024', 'max-width:1279.98', 'min-width:1280', 'max-height:699.98', 'min-height:700']);

export function offendingBreakpoints(source: string): string[] {
  const conditions = [...source.matchAll(/@(?:media|container)([^{;]*)\{/g)].map((match) => match[1] ?? '');
  const features = conditions.flatMap((condition) => [...condition.matchAll(/\(\s*((?:min-|max-)?(?:width|height))\s*(?::|[<>]=?)\s*([^)]*)\)/g)]);
  return features.map((match) => `${match[1]}:${(match[2] ?? '').trim().replace(/px$/, '')}`).filter((feature) => !ALLOWED.has(feature));
}

describe('layout breakpoints', () => {
  const root = `${node.cwd()}/src`;
  const files = fs.readdirSync(root, { recursive: true })
    .filter((file) => /\.(css|ts|html)$/.test(file) && !file.includes('generated') && !file.endsWith('.spec.ts'));

  it('uses no other breakpoint in any style, component or template', () => {
    expect(files).toEqual(expect.arrayContaining(['styles.css', 'app/shell/shell.css', 'app/features/auth/sign-in.css']));
    expect(files.flatMap((file) => offendingBreakpoints(fs.readFileSync(`${root}/${file}`, 'utf8')).map((found) => `${file} ${found}`))).toEqual([]);
  });

  it('replaces the Tailwind default breakpoints', () => {
    const styles = fs.readFileSync(`${root}/styles.css`, 'utf8');
    expect(styles).toContain('--breakpoint-*:initial;--breakpoint-sm:600px;--breakpoint-md:1024px;--breakpoint-lg:1280px');
  });

  it('would report a foreign breakpoint (negative control)', () => {
    expect(offendingBreakpoints('@media (max-width: 767.98px) { a {} } @media(min-width:801px) and (max-height:680px){}'))
      .toEqual(['max-width:767.98', 'min-width:801', 'max-height:680']);
    expect(offendingBreakpoints('@media (width < 640px) {}')).toEqual(['width:640']);
  });
});
