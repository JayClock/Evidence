"""Read published evidence with the Python standard library, without a runner."""

import json
import re
import runpy
import sys
from pathlib import Path
from urllib.parse import quote, unquote


TOTAL = "total_amount_minor"
TOTAL_PATH = '$["total_amount_minor"]'
HAL = "application/hal+json"


def one(rows, **fields):
    matches = [row for row in rows if all(row.get(k) == v for k, v in fields.items())]
    assert len(matches) == 1, (fields, len(matches))
    return matches[0]


def pointer(document, ref):
    assert ref == "#" or ref.startswith("#/"), ref
    for token in ref[2:].split("/") if ref != "#" else ():
        key = unquote(token).replace("~1", "/").replace("~0", "~")
        document = document[int(key) if isinstance(document, list) else key]
    return document


def target(flow_id, occurrence_id):
    return {"flowId": flow_id, "occurrenceId": occurrence_id}


def case_identity(row):
    return target(row["flowId"], row["occurrenceId"])


def obligation_prefix(identity):
    return "/".join(quote(part, safe="-_.!~*'()") for part in identity.values()) + "/"


def check_case(case, identity, suffixes):
    assert case_identity(case) == identity, "occurrence identity"
    step = case["step"]
    assert step["occurrenceId"] == identity["occurrenceId"], "step identity"
    prefix = obligation_prefix(identity)
    for obligation in case["obligations"]:
        assert (case_identity(obligation) == identity
                and obligation["obligationId"].startswith(prefix)
                and obligation["operationId"] == step["route"]["operationId"]), "obligation owner"
    assert sorted(row["obligationId"][len(prefix):] for row in case["obligations"]) == suffixes


def check_source(manifest, protocol):
    assert protocol["source"] == {
        **{key: manifest["source"][key] for key in ("modelId", "modelDigest", "policyDigest")},
        "kind": "publication",
        "planDigest": manifest["data"]["planDigest"],
    }, "publication source"


class ReleasedPublication:
    def __init__(self, reader, root):
        evidence_root = root / '.evidence'
        self.reader = reader(evidence_root / 'delivery' / 'implementation')
        self.acceptance_root = evidence_root / 'acceptance'
        self.release_root = evidence_root / 'delivery' / 'release'
        self.manifest = self.reader.manifest
        self.data = self.reader.inventory
        self.protocol = self.read_asset(self.data['shared']['protocol'])
        check_source(self.manifest, self.protocol)
        assert self.data['openApiBase'] == 'release-root'
        self.openapi = self.read_asset(self.data['openApi'], root=self.release_root)

    def read_asset(self, entry, *, root=None):
        return self.reader.read(entry['file'], entry['byteDigest'], root=root)

    def case(self, flow_id, occurrence_id):
        card, case, _ = self.reader.case(flow_id, occurrence_id)
        return card, case

    def operation(self, card, case):
        route = case["step"]["route"]
        op = one(card["operations"], routeId=route["id"], operationId=route["operationId"],
                 method=route["method"], path=route["path"])
        assert pointer(self.openapi, op["pointer"]) == op["operation"], "OpenAPI operation reference"
        return op

    def negative_source(self, case):
        derivation = case['derivation']
        data, source = self.case(derivation['sourceFlowId'], derivation['sourceStepRef'])
        negative = self.reader.negative(data, source, derivation['rule'], derivation.get('distinguishingKey'))
        assert negative == case, 'negative source reference'
        return case_identity(source)


def obligation(case, kind, path=None):
    return one((row for row in case["obligations"]
                if row["assertion"].get("target") == path
                and row["assertion"]["kind"] == kind))


def check_request(op, inputs):
    contract = op["contract"]
    forbidden = {field["name"] for field in contract["forbiddenFields"]}
    assert not forbidden.intersection(inputs), "forbidden request field"
    body = op["operation"]["requestBody"]["content"]["application/json"]["schema"]
    assert set(body["required"]) <= inputs.keys() <= body["properties"].keys()
    assert TOTAL not in body["properties"]
    return sorted(body["required"])


def problem(publication, case):
    source = publication.negative_source(case)
    assertions = case["step"]["assertions"]
    status = obligation(case, "status")["assertion"]["expected"]
    assert status == case["step"]["status"]
    fields = {}
    for name, path in (("type", "$.type"), ("code", "$.code"),
                       ("pointer", "$.errors[0].pointer")):
        fields[name] = assertions.get(path)
        if path in assertions:
            assert obligation(case, "json-equal", path)["assertion"]["expected"] == fields[name]
    return {"status": status, "source": source, **fields}


def reject(action, reason):
    try:
        action()
    except (AssertionError, ValueError) as error:
        assert str(error) == reason
        return reason
    raise AssertionError(f"Accepted invalid evidence: {reason}")


def source_node(root, location):
    return pointer(json.loads((root / location["file"]).read_bytes()), location["pointer"])


def markdown_section(document, anchor):
    marker = f'<a id="{anchor}"></a>'
    start = document.find(marker)
    assert start != -1 and document.find(marker, start + len(marker)) == -1, 'Markdown anchor'
    start += len(marker)
    end = document.find('<a id="', start)
    return document[start:] if end == -1 else document[start:end]


class SigningHandoff:
    def __init__(self, publication):
        self.publication = publication
        delivery = publication.reader.interaction_delivery(publication.acceptance_root)
        self.plan, self.tasks_md, self.interactions_md, self.acceptance, self.template = delivery
        assert all(self.template[key] is None for key in ('platform', 'build', 'ready', 'identity'))

    def signing(self, card, case, operation, negative, total):
        identity = case_identity(case)
        slice_key = card['sliceKey']
        step = case['step']
        operation_id = operation['operationId']
        interaction = one(item for item in card['interactions'] if identity in item['occurrences'])
        interaction_id = interaction['interactionId']
        assert interaction['operationRefs'] == [operation_id] and interaction['action'] == operation_id
        assert step['actingRoleRef'] in interaction['roleRefs']
        interaction_ref = {
            'interactionId': interaction_id, 'sliceKey': slice_key, 'occurrences': interaction['occurrences'],
        }
        for document in (self.plan, self.acceptance):
            assert one(document['interactions'], interactionId=interaction_id) == interaction_ref

        fields = step['inputs']
        forbidden = {field['name']: field['reason'] for field in operation['contract']['forbiddenFields']}
        assert len(interaction['inputs']) == len(fields) + len(forbidden)
        for name in fields:
            one(interaction['inputs'], fieldRef=name, source='user', required=True, writable=True)
        for name, reason in forbidden.items():
            one(interaction['inputs'], fieldRef=name, source='service', writable=False, forbiddenReason=reason)
        one(interaction['outcomes'], kind='accepted', source='service',
            factRef=f'{operation["entityRef"]}.{TOTAL}', detailRefs=[operation['canonicalReadRouteId']])
        assert all(row['requirement'] != 'visible' for row in interaction['observations']), 'undeclared UI observation'

        scene = one(self.acceptance['scenes'], occurrence=identity)
        assert scene['interactionId'] == interaction_id and scene['roleRefs'] == interaction['roleRefs']
        prerequisites = list(step['dependencies'])
        if step['navigation']['kind'] != 'entry':
            prerequisites.append(step['navigation']['fromStepRef'])
        if 'ifMatchFrom' in step:
            prerequisites.append(step['ifMatchFrom'])
        assert scene['prerequisites'] == list(dict.fromkeys(prerequisites)), 'scene prerequisites'
        assert len(scene['inputs']) == len(fields)
        for name, value in fields.items():
            one(scene['inputs'], fieldRef=name, source='user', value=value)
            one(scene['actions'], kind='provide', fieldRef=name)
        one(scene['actions'], kind='invoke', actionRef=interaction['action'])
        status = obligation(case, 'status')['obligationId']
        scene_obligations = [row for row in self.acceptance['clientObligations'] if row['occurrence'] == identity]
        assert sorted(scene['clientObligationRefs']) == sorted(row['clientObligationId'] for row in scene_obligations), \
            'scene obligations'
        for row in scene_obligations:
            assert row['interactionId'] == interaction_id and row['observer'] in scene['roleRefs'], 'obligation owner'
            assert row['observationKind'] not in ('value', 'visibility'), 'undeclared UI observation'
            one(scene['actions'], kind='observe', clientObligationRef=row['clientObligationId'])
        client_obligation = one(scene_obligations, observationKind='request')
        client_id = client_obligation['clientObligationId']
        assert (client_obligation['observer'] == step['actingRoleRef']
                and client_obligation['timing'] == 'after-action'
                and client_obligation['expected'] == {'fields': fields, 'forbidden': sorted(forbidden)}
                and client_obligation['sourceObligationRefs'] == [status]), 'client request obligation'

        client = one(self.plan['tasks'], sliceKey=slice_key, responsibility='client')
        service = one(self.plan['tasks'], sliceKey=slice_key, responsibility='service')
        verification = one(self.plan['tasks'], sliceKey=slice_key, responsibility='verification')
        requirements = [ref for row in client['scenarioPrerequisites']
                        if row['occurrence'] == identity for ref in row['requires']]
        assert [ref['occurrenceId'] for ref in requirements] == scene['prerequisites'], 'task scenario prerequisites'
        expected_scenarios = [dict(occurrence=identity, requires=requirements)] if requirements else []
        for task in (client, service, verification):
            assert (identity in task['occurrences'] and operation_id in task['operationRefs']
                    and interaction_id in task['interactionRefs']), 'task scope'
            scenarios = [row for row in task['scenarioPrerequisites'] if row['occurrence'] == identity]
            assert scenarios == expected_scenarios, 'task prerequisite identity'
        for ref in requirements:
            self.publication.reader.occurrence_operation(ref['flowId'], ref['occurrenceId'])
        client_id_ref = {'kind': 'client', 'clientObligationId': client_id}
        for task in (client, verification):
            assert client_id_ref in task['obligationRefs'], 'task client obligation'
        rejected = obligation(negative, 'json-equal', '$.errors[0].pointer')['obligationId']
        for task in (service, verification):
            for http_id in (total['obligationId'], rejected):
                assert {'kind': 'acceptance', 'obligationId': http_id} in task['obligationRefs'], 'task HTTP obligation'
        assert {client['taskId'], service['taskId']} <= set(verification['requires']), 'verification dependencies'
        batch = one(item for item in self.plan['batches'] if slice_key in item['sliceKeys'])
        assert all(task['taskId'] in batch['taskIds'] for task in (client, service, verification)), 'batch membership'

        binding = one(self.template['bindings'], **identity)
        assert binding['interactionId'] == interaction_id, 'binding interaction'
        assert binding['implementationTaskRef'] == client['taskId'], 'binding task'
        assert binding['clientObligationIds'] == scene['clientObligationRefs'], 'binding obligations'
        assert binding['action'] is None and not binding['observations'], 'undeclared binding observation'
        input_pointers = sorted('/' + name for name in fields)
        assert sorted(binding['inputs'], key=lambda slot: slot['pointer']) == [
            {'pointer': pointer, 'locator': None} for pointer in input_pointers
        ], 'binding inputs'

        task_id = client['taskId']
        occurrence_md = self.markdown(client, identity, interaction_id, client_id)
        if step['navigation']['kind'] == 'follow-hal':
            assert f'`{step["navigation"]["rel"]}`' in occurrence_md, 'current signing action'
        for ref in scene['prerequisites']:
            assert f'`{ref}`' in occurrence_md, 'Markdown prerequisite'
        amount = total['assertion']['expected']
        assert f'`{TOTAL_PATH}` = `{amount}`' in occurrence_md, 'readable amount'
        assert any(line.startswith('- **待确认**') and f'`{TOTAL}`' in line
                   for line in occurrence_md.splitlines()), 'undeclared amount display'
        return {
            'clientTaskId': task_id, 'serviceTaskId': service['taskId'],
            'verificationTaskId': verification['taskId'], 'batchId': batch['batchId'],
            'interactionId': interaction_id, 'clientObligationId': client_id,
            'prerequisites': requirements, 'inputPointers': input_pointers,
            'forbidden': forbidden, 'observations': binding['observations'],
        }

    def markdown(self, task, identity, interaction_id, client_id):
        slice_key = task['sliceKey']
        task_id = task['taskId']
        task_md = markdown_section(self.tasks_md, task_id)
        slice_path = f'(slices/{slice_key}.json)'
        assert slice_path in task_md, 'Markdown task card link'
        assert slice_path in markdown_section(self.interactions_md, slice_key), 'Markdown interaction card link'
        anchor = f'{slice_key}--{interaction_id}'
        interaction_md = markdown_section(self.interactions_md, anchor)
        assert f'(tasks.md#{task_id})' in interaction_md, 'Markdown task backlink'
        assert re.search(r'^- \*\*输入责任\*\* `total_amount_minor` .*`service`.*禁填.*derived$',
                         interaction_md, re.MULTILINE), 'Markdown field responsibility'
        label = f'[`{identity["flowId"]}` / `{identity["occurrenceId"]}`]'
        links = re.findall(re.escape(label) + r'\(interactions\.md#([^)]+)\)', task_md)
        assert len(links) == 1 and links[0].startswith(anchor + '--'), 'Markdown occurrence link'
        occurrence_md = markdown_section(self.interactions_md, links[0])
        assert f'#### `{identity["flowId"]}` / `{identity["occurrenceId"]}`' in occurrence_md
        assert f'- **客户端义务** `{client_id}`' in occurrence_md, 'Markdown client obligation'
        return occurrence_md


def signing(publication, handoff, model_root, flow):
    card, case = publication.case(flow, flow + "#sign")
    step = case["step"]
    op = publication.operation(card, case)
    total = obligation(case, "json-equal", TOTAL_PATH)
    rule_id = total["origin"]["ruleRef"]
    field = step["fields"][TOTAL]
    assert field["reason"] == "derived" and field["ruleRef"] == rule_id
    assert total["origin"]["field"] == field and total["origin"]["storyId"] == flow
    assert step["assertions"][TOTAL_PATH] == total["assertion"]["expected"]
    assert step["status"] == obligation(case, "status")["assertion"]["expected"] == 201
    assert obligation(case, "location")["assertion"]["expected"] is True
    assert op["operation"]["responses"]["201"]["headers"]["Location"]["required"] is True
    required = check_request(op, step["inputs"])
    for name in required:
        caller_field = one(op["contract"]["fields"], name=name)
        assert caller_field["reason"] == "caller" and caller_field["required"] is True
    reason = one(op["contract"]["forbiddenFields"], name=TOTAL)["reason"]
    assert reason == "derived"
    rule = one(card["rules"], id=rule_id)
    rule_entry = one(publication.data["rules"], id=rule_id)
    entity = one(publication.data["entities"], id=field["entityRef"])
    field_entry = one(entity["fields"], id=TOTAL)
    assert all(card["sliceKey"] in entry["sliceKeys"] for entry in (rule_entry, field_entry))
    assert rule_entry["source"] == rule["source"]
    assert source_node(model_root, rule["source"]) == rule["definition"]
    attribute = source_node(model_root, field_entry["source"])
    assert attribute["name"] == TOTAL and attribute["derivedByRuleRef"] == rule_id
    assert rule["definition"]["target"] == {"entityRef": field["entityRef"], "attribute": TOTAL}

    read = one(card["supportingReads"], routeId=op["canonicalReadRouteId"], method="GET")
    assert pointer(publication.openapi, read["pointer"]) == read["operation"]
    _, detail = publication.case(flow, flow + "#bill#discover")
    assert detail["step"]["route"]["id"] == read["routeId"]
    assert detail["step"]["navigation"] == {
        "kind": "follow-location", "fromStepRef": case["occurrenceId"],
    }
    negative_flow = flow + "__neg__sign__input-forbidden-field-total_amount_minor"
    _, negative = publication.case(negative_flow, negative_flow + "#reject")
    assert negative["derivation"]["sourceStepRef"] == case["occurrenceId"]
    assert negative["derivation"]["distinguishingKey"] == TOTAL
    error = problem(publication, negative)
    assert error["source"] == case_identity(case)
    assert "application/problem+json" in op["operation"]["responses"][str(error["status"])]["content"]
    return case, negative, {
        "identity": case_identity(case), "sliceKey": card["sliceKey"],
        "operationPointer": op["pointer"], "detailPointer": read["pointer"],
        "request": step["inputs"], "required": required, "totalResponsibility": reason,
        "successStatus": step["status"],
        "total": total["assertion"]["expected"], "obligationId": total["obligationId"],
        "dependsOn": case["dependsOn"], "dependencies": step["dependencies"],
        "fieldSource": field_entry["source"], "ruleSource": rule["source"], "problem": error,
        "handoff": handoff.signing(card, case, op, negative, total),
        "rejectedInput": reject(lambda: check_request(op, negative["step"]["inputs"]),
                                "forbidden request field"),
    }


def representations(publication, op, status):
    content = op["operation"]["responses"][str(status)]["content"][HAL]
    if "example" in content:
        yield content["example"]
    for example in content.get("examples", {}).values():
        if "$ref" in example:
            ref = example["$ref"]
            example = pointer(publication.openapi, ref)
            assert op["references"][ref] == example, "OpenAPI example reference"
        yield example["value"]


def hal_action(operation, edge, role, links):
    link = links.get(edge["rel"])
    return (operation["method"] == "POST" and role in operation["allowedRoles"]
            and edge["targetRouteId"] == operation["routeId"]
            and isinstance(link, dict) and link.get("href") == edge["hrefTemplate"]
            == operation["path"])


def current_hal(publication):
    read_card, detail = publication.case("direct-order", "direct-order#bill#discover")
    command_card, command = publication.case("direct-order", "direct-order#bill")
    _, sign = publication.case("direct-order", "direct-order#sign")
    read = publication.operation(read_card, detail)
    op = publication.operation(command_card, command)
    nav = command["step"]["navigation"]
    assert nav["kind"] == "follow-hal" and nav["fromStepRef"] == detail["occurrenceId"]
    rel = nav["rel"]
    edge = one(read_card["navigation"], sourceRouteId=read["routeId"], rel=rel,
               targetRouteId=op["routeId"])
    assert edge["targetSliceKey"] == command_card["sliceKey"]
    assert rel in detail["step"]["requiredLinkRels"] and rel in sign["step"]["forbiddenLinkRels"]
    role = command["step"]["actingRoleRef"]
    assert role == detail["step"]["actingRoleRef"]
    container = publication.protocol["data"]["hypermedia"]["actionContainer"]
    links = next(body[container] for body in representations(publication, read, 200)
                 if rel in body[container])
    without_action = {key: value for key, value in links.items() if key != rel}
    return {"rel": rel, "method": op["method"], "path": op["path"],
            "present": hal_action(op, edge, role, links),
            "removed": hal_action(op, edge, role, without_action),
            "otherRole": hal_action(op, edge, sign["step"]["actingRoleRef"], links)}


def named_result(links, name):
    result = links.get("ev:result", [])
    choices = result if isinstance(result, list) else [result]
    return next((link["href"] for link in choices if link.get("name") == name), None)


def async_poll(publication):
    flow = "standard-test-report"
    card, submitted = publication.case(flow, flow + "#run")
    step = submitted["step"]
    op = publication.operation(card, submitted)
    seam = one(card["asyncSeams"], requestRouteId=op["routeId"], httpAsyncAcceptance=True)
    assert step["status"] == obligation(submitted, "status")["assertion"]["expected"] == 202
    assert obligation(submitted, "location")["assertion"]["expected"] is True
    assert op["operation"]["responses"]["202"]["headers"]["Location"]["required"] is True
    poll = step["asyncPoll"]
    read = one(card["supportingReads"], routeId=op["canonicalReadRouteId"], method="GET")
    assert read["path"] == op["itemPath"]
    assert pointer(publication.openapi, read["pointer"]) == read["operation"]
    result = one(poll["results"])
    confirmation_card, confirmation = publication.case(flow, result["afterStepRef"])
    confirm = publication.operation(confirmation_card, confirmation)
    assert confirm["routeId"] in seam["confirmRouteIds"]
    assert set(result["parameters"].values()) <= confirmation["step"]["captures"].keys()
    result_read = one(confirmation_card["supportingReads"], routeId=confirm["canonicalReadRouteId"], method="GET")
    assert result["readerRoleRef"] in result_read["allowedRoles"]
    edge = one(card["navigation"], sourceRouteId=read["routeId"], rel="ev:result",
               targetRouteId=result_read["routeId"])
    assert edge["hrefTemplate"] == result_read["path"]
    assert obligation(submitted, "poll")["assertion"]["expected"] == 200
    assert obligation(submitted, "poll", result["name"])["assertion"]["expected"] == 200
    links = next(body["_links"] for body in representations(publication, read, 200)
                 if named_result(body["_links"], result["name"]))
    assert named_result(links, result["name"]) == edge["hrefTemplate"]
    without_result = {key: value for key, value in links.items() if key != "ev:result"}
    observation_id = f'{result["afterStepRef"]}#completed-{submitted["occurrenceId"]}'
    _, observation = publication.case(flow, observation_id)
    assert observation["step"]["route"]["id"] == read["routeId"]
    assert result["afterStepRef"] in observation["step"]["dependencies"]
    assert observation["step"]["navigation"] == {
        "kind": "follow-location", "fromStepRef": submitted["occurrenceId"],
    }
    completed = obligation(observation, "json-equal", "$.requestState")
    return {"status": step["status"], "readMethod": read["method"], "readPointer": read["pointer"],
            "maxAttempts": poll["maxAttempts"], "intervalMs": poll["intervalMs"],
            "resultName": result["name"], "afterStepRef": result["afterStepRef"],
            "resultPath": result_read["path"],
            "resultWithoutLink": named_result(without_result, result["name"]),
            "completionObservation": {
                "occurrenceId": observation_id,
                "target": completed["assertion"]["target"],
                "expected": completed["assertion"]["expected"],
            },
            "pollFields": sorted(poll)}


def main(reader, commodity_root, model_root, lab_root):
    publication_reader = runpy.run_path(str(reader))['Publication']
    commodity = ReleasedPublication(publication_reader, commodity_root)
    lab = ReleasedPublication(publication_reader, lab_root)
    handoff = SigningHandoff(commodity)
    direct, direct_negative, direct_report = signing(commodity, handoff, model_root, "direct-order")
    quote_case, quote_negative, quote_report = signing(commodity, handoff, model_root, "order-from-quotation")
    role_failure = "direct-order__neg__sign__auth-forbidden-role"
    _, whole_problem = commodity.case(role_failure, role_failure + "#reject")
    swapped = {**direct, "obligations": quote_case["obligations"]}
    stale = {
        **commodity.protocol,
        "source": {**commodity.protocol["source"], "planDigest": lab.data["planDigest"]},
    }
    return {
        "source": commodity.protocol["source"],
        "signing": [direct_report, quote_report], "wholeProblem": problem(commodity, whole_problem),
        "hal": current_hal(commodity), "async": async_poll(lab),
        "rejections": [
            reject(lambda: commodity.case(direct["flowId"], quote_case["occurrenceId"]),
                   "occurrence reference"),
            reject(lambda: check_case(swapped, case_identity(direct), []), "obligation owner"),
            reject(lambda: commodity.negative_source({
                **direct_negative, "negativeOf": quote_negative["negativeOf"],
            }), "negative source reference"),
            reject(lambda: check_source(commodity.manifest, stale), "publication source"),
            reject(lambda: lab.read_asset(commodity.data['openApi'], root=lab.release_root), 'file bytes'),
        ],
    }


if __name__ == "__main__":
    json.dump(main(*(Path(arg) for arg in sys.argv[1:])), sys.stdout)
