import assert from 'node:assert/strict';

// Read the timestamps exactly as rendered. UI may mix UTC and local offsets.
export function verifyWindow(text) {
  const instants = [
    ...text.matchAll(
      /(\d{4})年(\d+)月(\d+)日 (\d\d:\d\d) UTC([+-]\d\d:\d\d)?/g,
    ),
  ].map(([, year, month, day, time, offset]) =>
    Date.parse(
      year +
        '-' +
        month.padStart(2, '0') +
        '-' +
        day.padStart(2, '0') +
        'T' +
        time +
        (offset ?? 'Z'),
    ),
  );
  assert(
    instants.length >= 2 && instants.at(-1) - instants[0] === 72 * 3600 * 1000,
    'Expected a 72-hour window from the application',
  );
  return {
    from: new Date(instants[0]).toISOString(),
    until: new Date(instants.at(-1)).toISOString(),
  };
}
export function verifyOrder(text) {
  assert.match(text, /\n3\n/);
  assert.match(text, /¥15\.00\n/);
  assert.match(text, /系统自动核定[^]*¥45\.00/);
  return { quantity: 3, unitPriceMinor: 1500, totalMinor: 4500 };
}
