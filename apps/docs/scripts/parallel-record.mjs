// Only explicit start/resume → block/delivery intervals count. A PR being open
// (or a successful CI job) does not imply someone was working on the task.
function seconds(event) {
  if (
    !Number.isSafeInteger(event.id) ||
    !event.at.endsWith('Z') ||
    !Number.isFinite(Date.parse(event.at))
  ) {
    throw Error('Missing GitHub comment or UTC timestamp');
  }
  return Date.parse(event.at) / 1000;
}

export function measure(record) {
  const { base, lanes, gate, attempts } = record;
  const names = new Set(lanes.map((lane) => lane.name));
  if (
    !/^[a-f0-9]{40}$/.test(base) ||
    lanes.length !== 4 ||
    !['product', 'backend', 'frontend', 'qa'].every((name) => names.has(name))
  ) {
    throw Error('Expected four independent tracks and one baseline');
  }
  const edges = [];
  const ids = new Set();
  const tracks = lanes.map((lane) => {
    if (
      lane.base !== base ||
      !lane.pr ||
      !lane.issue ||
      !/^[a-f0-9]{40}$/.test(lane.commit)
    ) {
      throw Error('Unverified handoff or different baseline');
    }
    const { events } = lane;
    if (events[0]?.kind !== 'start' || events.at(-1)?.kind !== 'delivered') {
      throw Error('Incomplete handoff');
    }
    const intervals = [];
    let waiting = 0;
    for (const [index, event] of events.entries()) {
      const end = seconds(event);
      if (ids.has(event.id)) throw Error('Repeated evidence');
      ids.add(event.id);
      if (!index) continue;
      const previous = events[index - 1];
      const start = seconds(previous);
      const paused = previous.kind === 'blocked';
      if (
        end < start ||
        (paused
          ? event.kind !== 'resumed'
          : !['start', 'resumed'].includes(previous.kind) ||
            !['blocked', 'delivered'].includes(event.kind))
      ) {
        throw Error('Invalid event order');
      }
      intervals.push({ start, end, paused, source: event.id });
      if (paused) waiting += end - start;
      else edges.push([start, 1], [end, -1]);
    }
    return {
      ...lane,
      intervals,
      waiting,
      start: seconds(events[0]),
      end: seconds(events.at(-1)),
    };
  });
  edges.sort(([a], [b]) => a - b);
  let active = 0,
    overlap = 0,
    allFour = 0;
  const start = edges[0][0];
  let last = start;
  for (const [time, delta] of edges) {
    if (active >= 2) overlap += time - last;
    if (active === 4) allFour += time - last;
    active += delta;
    last = time;
  }
  const blocked = seconds(gate.blocked),
    resumed = seconds(gate.resumed);
  if (
    gate.blocked.id === gate.resumed.id ||
    ids.has(gate.blocked.id) ||
    ids.has(gate.resumed.id)
  )
    throw Error('Repeated evidence');
  if (last <= start || blocked < start || blocked > resumed || resumed < last)
    throw Error('Invalid integration window');
  if (!attempts.length) throw Error('No integration evidence');
  const required = new Set(record.required);
  if (!required.size || required.size !== record.required.length)
    throw Error('Missing or duplicate test inventory');
  const runs = new Set();
  const results = attempts.map((attempt) => {
    if (
      !attempt.run ||
      runs.has(attempt.run) ||
      !/^[a-f0-9]{40}$/.test(attempt.commit) ||
      attempt.commit !== attempt.reportCommit
    ) {
      throw Error('Run and report revisions differ');
    }
    runs.add(attempt.run);
    const observed = new Set();
    let passed = 0;
    for (const check of attempt.checks) {
      if (
        observed.has(check.id) ||
        !required.has(check.id) ||
        typeof check.passed !== 'boolean'
      )
        throw Error('Unexpected or duplicate result');
      observed.add(check.id);
      if (check.passed === true) passed++;
    }
    return {
      ...attempt,
      passed,
      expected: required.size,
      missing: [...required].filter((id) => !observed.has(id)),
    };
  });
  return {
    tracks,
    start,
    end: last,
    overlap,
    allFour,
    first: Math.min(...tracks.map((t) => t.end)),
    integrationWait: resumed - blocked,
    results,
  };
}
