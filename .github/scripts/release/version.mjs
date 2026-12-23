import semver from 'semver';
import nx from '../../../nx.json' with { type: 'json' };

export function tagPattern(group) {
  if (group !== 'cli' && group !== 'desktop')
    throw new Error('Expected release group cli or desktop');
  return nx.release.groups[group].releaseTag.pattern;
}

export function releaseInfo(group, version) {
  const pattern = tagPattern(group);
  // npm strips build metadata and accepts a leading v. Tags must round-trip.
  if (typeof version !== 'string' || semver.valid(version) !== version)
    throw new Error(
      `Expected a canonical SemVer without build metadata, got ${version}.`,
    );
  const prerelease = semver.prerelease(version) !== null;
  return {
    version,
    tag: pattern.replace('{version}', version),
    prerelease,
    ...(group === 'cli' && { distTag: prerelease ? 'next' : 'latest' }),
  };
}

export function parseTag(group, tag) {
  const [prefix] = tagPattern(group).split('{version}');
  if (!tag?.startsWith(prefix)) throw new Error(`Invalid ${group} tag ${tag}`);
  return releaseInfo(group, tag.slice(prefix.length));
}
