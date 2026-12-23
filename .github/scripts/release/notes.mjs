import { readFileSync } from 'node:fs';

export function releaseNotes(group, version, tag) {
  const file = `apps/${group}/CHANGELOG.md`;
  const sections = readFileSync(file, 'utf8')
    .split(/^##[ \t]+/m)
    .slice(1);
  for (const section of sections) {
    const [heading, ...body] = section.split('\n');
    const title = heading.startsWith('[')
      ? heading.slice(1, heading.indexOf(']'))
      : heading.split(/\s/, 1)[0];
    if ([version, `v${version}`, tag].includes(title))
      return body.join('\n').trim() + '\n';
  }
  throw new Error(`${file} is missing the ${version} section.`);
}

if (import.meta.main)
  process.stdout.write(releaseNotes(...process.argv.slice(2)));
