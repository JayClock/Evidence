import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repository = 'evidence-modeling/Evidence';
const managed = new Set(['Planned', 'Ready', 'Blocked']);

// GitHub's native workflows handle intake, closing and reopening. Never turn
// an unscheduled item or a manual pause into an assignment.
export function planChanges(items) {
  const tasks = items.filter(
    ({ isArchived, content, sequence }) =>
      !isArchived &&
      content?.repository?.nameWithOwner === repository &&
      content.state === 'OPEN' &&
      sequence?.number >= 1,
  );
  const current = Math.min(
    ...tasks
      .filter(
        ({ status, content }) =>
          status?.name === 'In Progress' ||
          (managed.has(status?.name) &&
            !content.issueDependenciesSummary.blockedBy),
      )
      .map(({ sequence }) => Math.floor(sequence.number / 100)),
  );
  const changes = [];
  for (const { id, content, status, prerequisites, sequence } of tasks) {
    const { number, blockedBy, issueDependenciesSummary } = content;
    const open = blockedBy.nodes.filter((issue) => issue.state === 'OPEN');
    if (open.length !== issueDependenciesSummary.blockedBy) {
      throw new Error(`Incomplete dependency list for #${number}`);
    }
    const refs = open
      .sort((a, b) => a.number - b.number)
      .map((issue) => {
        const repo = issue.repository.nameWithOwner;
        return `${repo === repository ? '' : repo}#${issue.number}`;
      })
      .join(' ');
    if (refs !== (prerequisites?.text ?? '')) {
      changes.push({ id, number, field: 'Prerequisites', value: refs });
    }
    if (!managed.has(status?.name)) continue;
    // A released dependency makes its task eligible immediately. Later
    // Planned tasks wait for their wave, without a synthetic issue blocker.
    const wave = Math.floor(sequence.number / 100);
    let next = 'Ready';
    if (open.length) next = 'Blocked';
    else if (status.name === 'Planned' && wave > current) next = 'Planned';
    if (status.name !== next) {
      changes.push({ id, number, field: 'Status', value: next });
    }
  }
  return changes;
}

function graphql(query, variables) {
  const response = execFileSync('gh', ['api', 'graphql', '--input', '-'], {
    input: JSON.stringify({ query, variables }),
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  return JSON.parse(response).data;
}

const query = `query($after: String) {
  user(login: "JayClock") {
    projectV2(number: 2) {
      id
      fields(first: 100) { nodes {
        ...on ProjectV2FieldCommon { id name }
        ...on ProjectV2SingleSelectField { options { id name } }
      } }
      items(first: 50, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id isArchived
          sequence: fieldValueByName(name: "Sequence") { ...on ProjectV2ItemFieldNumberValue { number } }
          status: fieldValueByName(name: "Status") { ...on ProjectV2ItemFieldSingleSelectValue { name } }
          prerequisites: fieldValueByName(name: "Prerequisites") { ...on ProjectV2ItemFieldTextValue { text } }
          content { ...on Issue {
            number state repository { nameWithOwner }
            issueDependenciesSummary { blockedBy }
            blockedBy(first: 100) { nodes { number state repository { nameWithOwner } } }
          } }
        }
      }
    }
  }
}`;

function sync(apply) {
  let project;
  let after = null;
  const items = [];
  do {
    project = graphql(query, { after }).user.projectV2;
    const { nodes, pageInfo } = project.items;
    items.push(...nodes);
    after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (after);

  const fields = new Map(project.fields.nodes.map((f) => [f.name, f]));
  const options = new Map(
    fields.get('Status').options.map((o) => [o.name, o.id]),
  );
  if (
    !fields.has('Sequence') ||
    !fields.has('Prerequisites') ||
    ![...managed].every((name) => options.has(name))
  ) {
    throw new Error('Check Evidence Roadmap fields and status options');
  }
  const changes = planChanges(items);
  for (const { id, number, field, value } of changes) {
    console.log(`#${number} ${field} → ${value || '(clear)'}`);
    if (!apply) continue;
    const input = {
      projectId: project.id,
      itemId: id,
      fieldId: fields.get(field).id,
    };
    if (!value) {
      graphql(
        `
          mutation ($input: ClearProjectV2ItemFieldValueInput!) {
            clearProjectV2ItemFieldValue(input: $input) {
              clientMutationId
            }
          }
        `,
        { input },
      );
    } else {
      input.value =
        field === 'Status'
          ? { singleSelectOptionId: options.get(value) }
          : { text: value };
      graphql(
        `
          mutation ($input: UpdateProjectV2ItemFieldValueInput!) {
            updateProjectV2ItemFieldValue(input: $input) {
              clientMutationId
            }
          }
        `,
        { input },
      );
    }
  }
  console.log(
    `${items.length} project items, ${changes.length} ${apply ? 'applied' : 'proposed'} changes`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  sync(process.argv.includes('--apply'));
}
