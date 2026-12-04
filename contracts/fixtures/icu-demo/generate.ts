/* Writes the generated contract examples and seed migration V005 from the dataset; `--check` fails when the committed
 * files differ (drift check). */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EMPLOYEES, POLICY, WEEK_SHIFTS } from './dataset.ts';
import { buildExamples } from './examples.ts';
import { validateRoster } from './rules.ts';
import { buildSeed } from './seed.ts';

const directory = fileURLToPath(new URL('../../examples/icu/', import.meta.url));
export const SEED_FILE = 'V005__synthetic_icu_demo_state.sql';
const seedPath = fileURLToPath(new URL(`../../../services/core-api/src/main/resources/db/seed/${SEED_FILE}`, import.meta.url));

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

export const renderSeed = (): Map<string, string> => new Map([[SEED_FILE, buildSeed()]]);
export const readCommittedSeed = (): Map<string, string> =>
  new Map(existsSync(seedPath) ? [[SEED_FILE, readFileSync(seedPath, 'utf8')]] : []);

export const readCommitted = (): Map<string, string> =>
  new Map(readdirSync(directory).map((name) => [name, readFileSync(`${directory}${name}`, 'utf8')]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rendered = renderFiles();
  if (process.argv.includes('--check')) {
    const differences = [...drift(rendered, readCommitted()), ...drift(renderSeed(), readCommittedSeed())];
    if (differences.length > 0) {
      console.error(`Generated files are out of date (run \`npm run fixtures\`):\n${differences.join('\n')}`);
      process.exit(1);
    }
    console.log(`${rendered.size} generated examples and the seed migration match.`);
  } else {
    rmSync(directory, { recursive: true, force: true });
    mkdirSync(directory, { recursive: true });
    for (const [name, text] of rendered) writeFileSync(`${directory}${name}`, text);
    writeFileSync(seedPath, buildSeed());
    console.log(`Wrote ${rendered.size} examples and ${SEED_FILE}.`);
  }
}
