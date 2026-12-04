/* Writes the generated contract examples from the dataset; `--check` fails when the committed files differ (drift check). */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EMPLOYEES, POLICY, WEEK_SHIFTS } from './dataset.ts';
import { buildExamples } from './examples.ts';
import { validateRoster } from './rules.ts';

const directory = fileURLToPath(new URL('../../examples/icu/', import.meta.url));

export function renderFiles(): Map<string, string> {
  const violations = validateRoster(WEEK_SHIFTS, EMPLOYEES, POLICY);
  if (violations.length > 0) throw new Error(`The dataset breaks hard rules:\n${violations.join('\n')}`);
  return new Map(Object.entries(buildExamples()).map(([name, example]) => [`${name}.json`, `${JSON.stringify(example, null, 2)}\n`]));
}

/** Differences between the rendered files and a directory's content: changed, missing and unexpected files. */
export function drift(rendered: ReadonlyMap<string, string>, committed: ReadonlyMap<string, string>): string[] {
  return [
    ...[...rendered].flatMap(([name, text]) => (committed.get(name) === text ? [] : [`${name}: ${committed.has(name) ? 'differs' : 'missing'}`])),
    ...[...committed.keys()].filter((name) => !rendered.has(name)).map((name) => `${name}: not generated`),
  ];
}

export const readCommitted = (): Map<string, string> =>
  new Map(readdirSync(directory).map((name) => [name, readFileSync(`${directory}${name}`, 'utf8')]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rendered = renderFiles();
  if (process.argv.includes('--check')) {
    const differences = drift(rendered, readCommitted());
    if (differences.length > 0) {
      console.error(`Generated examples are out of date (run \`npm run fixtures\`):\n${differences.join('\n')}`);
      process.exit(1);
    }
    console.log(`${rendered.size} generated examples match.`);
  } else {
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { recursive: true });
    for (const [name, text] of rendered) writeFileSync(`${directory}${name}`, text);
    console.log(`Wrote ${rendered.size} examples.`);
  }
}
