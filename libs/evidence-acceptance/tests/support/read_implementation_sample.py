"""Read published implementation contracts offline using only the Python standard library."""

import hashlib
import json
import sys
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote


def require(condition, issue):
    if not condition:
        raise ValueError(issue)


def one(items, predicate, issue):
    matches = [item for item in items if predicate(item)]
    require(len(matches) == 1, issue)
    return matches[0]


def encoded(value):
    return quote(value, safe="~!*'()")



def canonical_json(value):
    if isinstance(value, dict):
        keys = sorted(value, key=lambda key: key.encode('utf-16-be', 'surrogatepass'))
        return '{' + ','.join(canonical_json(key) + ':' + canonical_json(value[key]) for key in keys) + '}'
    if isinstance(value, list):
        return '[' + ','.join(map(canonical_json, value)) + ']'
    if type(value) in (int, float):
        if value == 0:
            return '0'
        number = Decimal(repr(float(value)))
        if 1e-6 <= abs(value) < 1e21:
            decimal = format(number, 'f')
            return decimal.rstrip('0').rstrip('.') if '.' in decimal else decimal
        mantissa, exponent = format(number.normalize(), 'e').split('e')
        return f'{mantissa}e{int(exponent):+d}'
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return ''.join(f'\\u{ord(char):04x}' if '\ud800' <= char <= '\udfff' else char for char in text)


def plan_digest(plan):
    return 'sha256:' + hashlib.sha256((canonical_json(plan) + '\n').encode()).hexdigest()

class Publication:
    def __init__(self, root):
        self.root = root
        self.manifest = self.read('manifest.json')
        require(self.manifest['kind'] == 'ImplementationManifest'
                and set(self.manifest) == {'kind', 'source', 'data'}, 'manifest shape')
        self.inventory = self.manifest['data']
        require('sliceVersion' not in self.inventory and 'bruno' not in self.inventory,
                'inventory shape')
        self.index = self.inventory['occurrenceIndex']
        self.flows = None
        self.obligations = None

    def read(self, file, digest=None, *, root=None):
        return json.loads(self.read_bytes(file, digest, root=root))

    def read_bytes(self, file, digest=None, *, root=None):
        content = ((self.root if root is None else root) / file).read_bytes()
        if digest is not None:
            require('sha256:' + hashlib.sha256(content).hexdigest() == digest, 'file bytes')
        return content

    def interaction_delivery(self):
        require('batches' not in self.inventory, 'implementation batches belong to the plan')

        def implementation(file):
            entry = one(self.inventory['products'].values(),
                        lambda item: file in item['files'], f'product reference for {file}')
            require(entry['base'] == 'implementation-root', f'product base for {file}')
            return self.read_bytes(file, entry['files'][file])

        plan = json.loads(implementation('plan.json'))
        require(set(plan) == {'kind', 'source', 'data'} and plan['kind'] == 'ImplementationPlan'
                and plan['source'] == self.manifest['source'], 'ImplementationPlan source or shape')
        return (plan['data'], implementation('tasks.md').decode(), implementation('interactions.md').decode())

    def row(self, flow_id, occurrence_id):
        flow = one(self.index['flows'], lambda item: item['id'] == flow_id, 'flow reference')
        return one(flow['steps'], lambda row: self.index['occurrenceIds'][row[0]] == occurrence_id,
                   'occurrence reference')

    def step(self, flow_id, occurrence_id):
        return one(self.flows[flow_id]['steps'], lambda item: item['occurrenceId'] == occurrence_id,
                   'plan occurrence')

    def case(self, flow_id, occurrence_id):
        _, owner, checks, operation_index = self.row(flow_id, occurrence_id)
        require(operation_index is not None, 'excluded operation')
        entry = self.inventory['slices'][owner]
        card = self.read(entry['file'], entry['byteDigest'])
        require(card['kind'] == 'ImplementationSlice'
                and set(card) == {'kind', 'source', 'data'}
                and card['source']['modelId'] == self.manifest['source']['modelId']
                and card['source']['contentDigest'] == entry['semanticDigest'], 'card identity')
        data = card['data']
        require(data['sliceKey'] == entry['sliceKey'], 'slice key')
        rule_ids = {rule['id'] for rule in data['rules']}
        indexed_rules = [rule['id'] for rule in self.inventory['rules'] if data['sliceKey'] in rule['sliceKeys']]
        require(len(data['rules']) == len(rule_ids) == len(indexed_rules)
                and rule_ids == set(indexed_rules), 'slice rule ownership')
        case = one(data['cases'], lambda item: (item['flowId'], item['occurrenceId']) ==
                   (flow_id, occurrence_id), 'card occurrence')
        require(case['step']['occurrenceId'] == occurrence_id, 'rebound occurrence')
        prefix = f'{encoded(flow_id)}/{encoded(occurrence_id)}/'
        indexed = {prefix + suffix for suffix in self.index['obligationSets'][checks]}
        require(indexed == {item['obligationId'] for item in case['obligations']}, 'obligation index')
        operation = one(data['operations'],
                        lambda op: op['routeId'] == case['step']['route']['id'], 'case operation')
        require(operation['operationId'] == case['step']['route']['operationId']
                and all(operation.get(key) == value for key, value in entry['operations'][operation_index].items()),
                'operation identity')
        validate_rules(data, operation)
        validate_lifecycles(data, self.inventory['slices'])
        decisions = [dict(requestRef=life['requestRef'], transitions=[
            {key: change[key] for key in ('to', 'event', 'ruleRef', 'operationIds')}
            for change in life['transitions']]) for life in data['requestLifecycles']]
        require(decisions == entry.get('requestDecisions'), 'request decisions differ')
        return data, case, operation

    def load_plan(self, plan):
        require(plan['kind'] == 'AcceptancePlan'
                and set(plan) == {'kind', 'source', 'data'}
                and plan['source'] == self.manifest['source'], 'plan source or shape')
        data = plan['data']
        require('examples' in data and 'exampleValues' not in data, 'Obsolete plan. Run evidence export.')
        examples = data['examples']
        for ref, fact in examples.items():
            require(plan_digest(fact) == ref, 'example digest')
        seen = set()
        for flow in data['flows']:
            require(flow['id'] not in seen and set(flow['dependsOnFlows']) <= seen, 'flow dependency')
            seen.add(flow['id'])
            occurrences = set()
            for step in flow['steps']:
                require(step['occurrenceId'] not in occurrences, 'duplicate occurrence')
                occurrences.add(step['occurrenceId'])
                if 'exampleRef' in step:
                    fact = examples.get(step['exampleRef'])
                    require(fact and fact['origin'] == step['provenance'], 'example origin')
        require(plan_digest(plan) == self.inventory['planDigest'], 'acceptance plan digest')
        self.flows = {flow['id']: flow for flow in plan['data']['flows']}
        self.obligations = {item['obligationId']: item for item in plan['data']['obligations']}

    def verify_case(self, case):
        if self.flows is None:
            self.load_plan(self.read('acceptance-plan.json'))
        require(case['step'] == self.step(case['flowId'], case['occurrenceId']), 'rebound occurrence')
        for item in case['obligations']:
            require(item == self.obligations[item['obligationId']], 'obligation binding')

    def operation(self, route_id, slice_key):
        entry = one(self.inventory['slices'], lambda item: item['sliceKey'] == slice_key, 'target slice')
        return one(entry['operations'], lambda item: item['routeId'] == route_id, 'target operation')

    def occurrence_operation(self, flow_id, occurrence_id):
        _, owner, _, operation = self.row(flow_id, occurrence_id)
        require(operation is not None, 'excluded operation')
        return self.inventory['slices'][owner]['operations'][operation]

    def navigation_target(self, edge):
        if 'targetSliceKey' in edge:
            target = self.operation(edge['targetRouteId'], edge['targetSliceKey'])
        else:
            target = one(self.inventory['excludedOperations'], lambda item: item['routeId'] == edge['targetRouteId'],
                         'target operation')
        require((edge['kind'] == 'link') == (target['method'] == 'GET') and edge['hrefTemplate'] == target['path'],
                'target method or path')
        return target

    def negative(self, data, source, rule, field=None):
        source_identity = (source['flowId'], source['occurrenceId'])
        case = one(data['cases'], lambda item: item.get('derivation', {}).get('rule') == rule
                   and (field is None or item['derivation']['distinguishingKey'] == field)
                   and (item['derivation']['sourceFlowId'], item['derivation']['sourceStepRef']) == source_identity,
                   'negative within card')
        flows = self.index['flows']
        occurrences = self.index['occurrenceIds']
        position = next(index for index, flow in enumerate(flows) if flow['id'] == case['flowId'])
        failure, authored_flow, authored_step = self.index['negativeSources'][position]
        authored = flows[authored_flow]
        _, source_owner, _, source_operation = self.row(*source_identity)
        occurrence, owner, _, operation = flows[position]['steps'][failure]
        require((authored['id'], occurrences[authored['steps'][authored_step][0]]) == source_identity
                and case['negativeOf'] == dict(zip(('flowId', 'occurrenceId'), source_identity))
                and (occurrences[occurrence], owner, operation) == (case['occurrenceId'], source_owner, source_operation)
                and case['step']['route'] == source['step']['route'], 'negative source')
        if self.flows is not None:
            self.verify_case(case)
            require(self.flows[case['flowId']]['derivation'] == case['derivation'], 'negative plan binding')
        return case


TOTAL = 'total_amount_minor'
RULE_CATEGORIES = {'precondition': 'guards', 'eligibility': 'guards', 'derivation': 'derivations',
                   'invariant': 'invariants', 'completion': 'completions', 'breach': 'breaches'}


def validate_rules(data, operation):
    expected = {category: [] for category in RULE_CATEGORIES.values()}
    for entry in data['rules']:
        definition = entry['definition']
        require(entry['id'] == definition['id'], 'rule identity')
        owner = (definition['target']['entityRef'] if definition['kind'] == 'derivation'
                 else definition['trigger']['subjectRef'])
        if owner == operation['entityRef']:
            expected[RULE_CATEGORIES[definition['kind']]].append(entry['id'])
    require(all(sorted(ids) == sorted(operation['contract']['ruleRefs'][category])
                for category, ids in expected.items()), 'operation rule binding')


def validate_lifecycles(data, slices):
    if not data['requestLifecycles']:
        return
    rules = {item['id']: item['definition'] for item in data['rules']}
    for lifecycle in data['requestLifecycles']:
        decisions = {rule['id'] for rule in rules.values() if rule['kind'] in ('completion', 'breach')
                     and rule['trigger'].get('requestRef', rule['trigger']['subjectRef']) == lifecycle['requestRef']}
        require(sorted(decisions) == sorted(change['ruleRef'] for change in lifecycle['transitions']),
                'completion proof missing')
        for change in lifecycle['transitions']:
            definition = rules[change['ruleRef']]
            trigger = definition['trigger']
            commands = [op['operationId'] for entry in slices for op in entry['operations']
                        if op['method'] == 'POST' and op['entityRef'] == trigger['subjectRef']
                        and trigger['event'] == 'on_emit']
            require(change['event'] == trigger['event'] and sorted(change['operationIds']) == sorted(commands)
                    and change['to'] == ('completed' if definition['kind'] == 'completion' else 'breached'),
                    'lifecycle operation binding')


def require_role(role, operation, omit_auth=False):
    require(omit_auth or not operation['allowedRoles'] or role in operation['allowedRoles'], 'operation role')


def schema_of(operation, content):
    schema = content['schema']
    visited = set()
    while '$ref' in schema:
        ref = schema['$ref']
        require(ref not in visited, 'cyclic root schema')
        visited.add(ref)
        schema = operation['references'][ref]
    return schema


def accepts_signing_body(schema, forbidden, body):
    properties = schema['properties']
    types = {'integer': int, 'string': str}
    return (not set(body) & forbidden
            and set(schema['required']) <= body.keys()
            and (schema.get('additionalProperties') is not False or body.keys() <= properties.keys())
            and all(type(value) is types[properties[key]['type']] for key, value in body.items()
                    if key in properties))


def signing_request(case, operation):
    step = case['step']
    schema = schema_of(operation, operation['operation']['requestBody']['content']['application/json'])
    forbidden = {field['name']: field['reason'] for field in operation['contract']['forbiddenFields']}
    body = {key: step['inputs'][key] for key in schema['properties'] if key in step['inputs']}
    require(accepts_signing_body(schema, forbidden.keys(), step['inputs']) and body == step['inputs'], 'request schema')
    invalid_forms = [dict(body, total_amount_minor=0), dict(body, quantity=None),
                     {key: value for key, value in body.items() if key != 'quantity'}]
    require(not any(accepts_signing_body(schema, forbidden.keys(), value) for value in invalid_forms),
            'accepted invalid request body')
    return dict(body=body, schema=schema, forbidden=forbidden, path=operation['path'], method=operation['method'])


def canonical_read(data, operation):
    read = one(data['supportingReads'], lambda read: read['routeId'] == operation['canonicalReadRouteId'],
               'canonical read')
    require(read['method'] == 'GET' and read['path'] == operation['itemPath']
            and read['entityRef'] == operation['entityRef'], 'canonical read binding')
    return read


def signing_problem(case, operation):
    step = case['step']
    status = step['status']
    require_role(step['actingRoleRef'], operation)
    response = operation['operation']['responses'][str(status)]
    schema = schema_of(operation, response['content']['application/problem+json'])
    require('errors' not in schema['required'], 'whole-request problem requires field errors')
    require(step['assertions']['$.status'] == status == 422, 'problem status')
    problem = {'status': status, 'code': step['assertions']['$.code'], 'type': step['assertions']['$.type'],
               'actingRoleRef': step['actingRoleRef']}
    if '$.errors[0].pointer' in step['assertions']:
        require('pointer' in schema['properties']['errors']['items']['properties'], 'problem pointer unavailable')
        problem['pointer'] = step['assertions']['$.errors[0].pointer']
    return problem


def direct_evidence(publication):
    data, case, operation = publication.case('direct-order', 'direct-order#sign')
    request = signing_request(case, operation)
    step = case['step']
    require_role(step['actingRoleRef'], operation)
    require(step['status'] == 201 and step['requiresLocation'] and request['forbidden'][TOTAL] == 'derived',
            'direct signing response or field ownership')
    read = canonical_read(data, operation)
    success = operation['operation']['responses']['201']
    forbidden = signing_problem(publication.negative(data, case, 'input.forbidden_field', TOTAL), operation)
    conflict = signing_problem(publication.negative(data, case, 'idempotency.conflict'), operation)
    require(forbidden['pointer'] == '/' + TOTAL and 'pointer' not in conflict, 'wrong problem scope')
    return dict(**request, actingRoleRef=step['actingRoleRef'], status=step['status'], location=success['headers']['Location'],
                detail={key: read[key] for key in ('method', 'path', 'operationId')},
                problems={'forbiddenField': forbidden, 'idempotencyConflict': conflict})


def procurement(publication, flow_id):
    occurrence_id = flow_id + '#sign'
    data, case, operation = publication.case(flow_id, occurrence_id)
    request = signing_request(case, operation)
    publication.verify_case(case)
    step = case['step']
    amount = one(case['obligations'], lambda item: item['assertion'].get('target') == f'$["{TOTAL}"]', 'amount')
    field = step['fields'][TOTAL]
    require(field['reason'] == request['forbidden'][TOTAL] == 'derived' and amount['origin']['field'] == field, 'amount ownership')
    rule = one(data['rules'], lambda item: item['id'] == field['ruleRef'], 'missing amount rule')
    entity = one(publication.inventory['entities'], lambda item: item['id'] == field['entityRef'], 'entity reference')
    field_ref = one(entity['fields'], lambda item: item['id'] == TOTAL, 'field reference')['source']
    require_role(step['actingRoleRef'], operation)
    negative = publication.negative(data, case, 'input.forbidden_field', TOTAL)
    require_role(negative['step']['actingRoleRef'], operation)
    detail_route = canonical_read(data, operation)
    steps = publication.flows[flow_id]['steps']
    detail = one(steps, lambda item: item['route']['id'] == detail_route['routeId'] and
                 item['navigation'] == {'kind': 'follow-location', 'fromStepRef': occurrence_id}, 'detail occurrence')
    require_role(detail['actingRoleRef'], detail_route, detail.get('omitAuth'))
    prerequisites = [publication.step(flow_id, ref)['route']['operationId'] for ref in step['dependencies']]
    return dict(sliceKey=data['sliceKey'], flowId=flow_id, occurrenceId=occurrence_id,
                status=step['status'], operation=step['route']['operationId'], **request,
                pointer=operation['pointer'], parameters=step['parameters'],
                navigation=step['navigation'], roles=operation['allowedRoles'], actingRoleRef=step['actingRoleRef'],
                guards=operation['contract']['ruleRefs']['guards'],
                channelBasis=operation['contract'].get('channelBasisRef'),
                prerequisites=prerequisites, dependsOn=case['dependsOn'],
                amount=amount, fieldSource=field_ref, rule=rule, detail=detail['occurrenceId'],
                detailPath=detail_route['path'], detailActor=detail['actingRoleRef'], cache=detail_route['contract']['cacheContract'],
                negative=negative)


def live_href(response, rel, name=None):
    links = response.get('_links', {}).get(rel, [])
    if isinstance(links, dict):
        links = [links]
    candidates = [link['href'] for link in links if name is None or link.get('name') == name]
    return candidates[0] if len(candidates) == 1 else None


def polling(publication, flow_id='standard-test-report', occurrence_id='standard-test-report#run'):
    data, case, operation = publication.case(flow_id, occurrence_id)
    publication.verify_case(case)
    step = case['step']
    poll = step['asyncPoll']
    read = one(data['supportingReads'], lambda item: item['routeId'] == operation['canonicalReadRouteId'], 'poll read')
    result = one(poll['results'], lambda item: True, 'expected one polling result')
    edge = one(data['navigation'], lambda item: item['sourceRouteId'] == read['routeId'] and
               item['kind'] == 'link' and item['rel'] == 'ev:result' and item.get('name') == result['name'],
               'missing named polling result')
    target = publication.navigation_target(edge)
    for link in data['navigation']:
        if (link['sourceRouteId'] == operation['routeId'] and link['kind'] == 'link'
                and link['rel'] == edge['rel'] and link.get('name') == result['name']):
            require(publication.navigation_target(link) == target, 'confirmation result operation')
    confirmation_step = publication.step(flow_id, result['afterStepRef'])
    command = publication.occurrence_operation(flow_id, result['afterStepRef'])
    require(command['routeId'] == confirmation_step['route']['id'] and command['method'] == 'POST'
            and command['purpose'] == 'confirm' and target['routeId'] == command['canonicalReadRouteId']
            and target['entityRef'] == command['entityRef'], 'confirmation result operation')
    require_role(step['actingRoleRef'], operation)
    require_role(step['actingRoleRef'], read, poll.get('omitAuth'))
    require_role(confirmation_step['actingRoleRef'], command, confirmation_step.get('omitAuth'))
    require_role(result['readerRoleRef'], target, result.get('omitAuth'))
    life = one(data['requestLifecycles'], lambda item: item['requestRef'] == read['entityRef'], 'missing request lifecycle')
    confirmation = command['operationId']
    schema = schema_of(read, read['operation']['responses']['200']['content']['application/hal+json'])
    require(schema['properties'][life['stateField']]['enum'] == [life['initialState'], *life['terminalStates']],
            'lifecycle differs from GET schema')
    return dict(sliceKey=data['sliceKey'], flowId=flow_id, occurrenceId=case['occurrenceId'],
                accepted=step['status'], location=operation['operation']['responses']['202']['headers']['Location'],
                read=read['operationId'], readMethod=read['method'], readPath=read['path'], poll=poll,
                edge=edge, target=target, lifecycle=life, state=schema['properties'][life['stateField']],
                confirmation=confirmation, pollActor=step['actingRoleRef'], confirmationActor=confirmation_step['actingRoleRef'],
                pollObligations=[item for item in case['obligations']
                                                          if item['assertion']['kind'] == 'poll'])


def poll_outcome(facts, status, body, attempt):
    if status == 404:
        return 'retry-policy-undeclared'
    if status != 200:
        return 'http-failure'
    state = body.get(facts['lifecycle']['stateField'])
    if state == 'breached':
        return 'breached'
    selector = facts['edge']
    if live_href(body, selector['rel'], selector['name']):
        return 'read-result'
    if state in facts['lifecycle']['terminalStates']:
        return 'completion-evidence-missing'
    if attempt >= facts['poll']['maxAttempts']:
        return 'attempts-exhausted'
    return 'read-again'


def main(root):
    purchase = Publication(root / 'commodity-rfp')
    lab = Publication(root / 'lab-testing-commission')
    asynchronous = polling(lab)
    observed = json.loads((root / 'observed-hal.json').read_bytes())
    card, _, write = purchase.case('direct-order', 'direct-order#sign')
    relation = observed['relation']
    edge = one(card['navigation'], lambda item: item['sourceRouteId'] == write['canonicalReadRouteId']
               and item['rel'] == relation and item['kind'] == 'action', 'action reference')
    require(purchase.navigation_target(edge)['method'] == 'POST', 'action method')
    body = observed['body']
    current = live_href(body, relation)
    del body['_links'][relation]
    require(current and live_href(body, relation) is None, 'missing live action must not use a static address')

    selector = asynchronous['edge']
    states = asynchronous['lifecycle']
    state_field = states['stateField']
    pending = {state_field: states['initialState']}
    completed = {state_field: 'completed'}
    available = dict(completed, _links={selector['rel']: {'name': selector['name'], 'href': '/result'}})
    foreign = dict(pending, _links={selector['rel']: {'name': 'other-result', 'href': '/other'}})
    return {'signing': [procurement(purchase, flow) for flow in ('direct-order', 'order-from-quotation')],
            'async': asynchronous, 'hal': {'available': current, 'withoutRelation': live_href(body, relation)},
            'pollOutcomes': {
                'pending': poll_outcome(asynchronous, 200, pending, 1),
                'namedResult': poll_outcome(asynchronous, 200, available, 1),
                'foreignResult': poll_outcome(asynchronous, 200, foreign, 1),
                'forbidden': poll_outcome(asynchronous, 403, {}, 1),
                'notFound': poll_outcome(asynchronous, 404, {}, 1),
                'breached': poll_outcome(asynchronous, 200, {state_field: 'breached'}, 1),
                'completionWithoutLink': poll_outcome(asynchronous, 200, completed, 1),
                'exhausted': poll_outcome(asynchronous, 200, pending, asynchronous['poll']['maxAttempts']),
            }}


if __name__ == '__main__':
    root = Path(sys.argv[1])
    if sys.argv[2:] == ['--direct-request']:
        print(json.dumps(direct_evidence(Publication(root))))
    elif sys.argv[2:3] == ['--polling']:
        print(json.dumps(polling(Publication(root), *sys.argv[3:])))
    elif sys.argv[2:3] == ['--procurement']:
        print(json.dumps(procurement(Publication(root), sys.argv[3])))
    else:
        print(json.dumps(main(root)))
