"""Read P4 fixture facts from an AcceptancePlan v1 JSON document on stdin."""

import json
import sys


AMOUNT = "total_amount_minor"
AMOUNT_PATH = '$["total_amount_minor"]'


def one(items, label):
    matches = list(items)
    if len(matches) != 1:
        raise ValueError(f"Expected one {label}, got {len(matches)}")
    return matches[0]


def select(row, *keys):
    return {key: row[key] for key in keys}


def flow_of(data, flow_id):
    return one((flow for flow in data["flows"] if flow["id"] == flow_id), flow_id)


def step_of(flow, occurrence_id):
    return one(
        (step for step in flow["steps"] if step["occurrenceId"] == occurrence_id),
        occurrence_id,
    )


def obligations_of(data, flow, step):
    return [
        obligation for obligation in data["obligations"]
        if obligation["flowId"] == flow["id"]
        and obligation["occurrenceId"] == step["occurrenceId"]
        and obligation["operationId"] == step["route"]["operationId"]
    ]


def signing_scenario(data, flow_id):
    flow = flow_of(data, flow_id)
    occurrence_id = f"{flow_id}#sign"
    step = step_of(flow, occurrence_id)
    field = step["fields"][AMOUNT]
    if field["reason"] != "derived" or AMOUNT in step["inputs"]:
        raise ValueError(f"{occurrence_id}: derived amount must be omitted from the request")
    amount = one(
        (
            row for row in obligations_of(data, flow, step)
            if row["assertion"].get("target") == AMOUNT_PATH
        ),
        "signing amount obligation",
    )
    origin = amount["origin"]
    if origin["field"] != field or origin["ruleRef"] != field["ruleRef"]:
        raise ValueError(f"{occurrence_id}: amount obligation has the wrong field source")
    detail = step_of(flow, f"{flow_id}#bill#discover")
    if detail["navigation"] != {"kind": "follow-location", "fromStepRef": occurrence_id}:
        raise ValueError(f"{occurrence_id}: detail read has the wrong source")
    navigation = step["navigation"]
    if navigation["kind"] == "follow-hal":
        action_source = step_of(flow, navigation["fromStepRef"])
        if navigation["rel"] not in action_source["requiredLinkRels"]:
            raise ValueError(f"{occurrence_id}: missing HAL action relation {navigation['rel']}")

    negative_id = f"{flow_id}__neg__sign__input-forbidden-field-{AMOUNT}"
    negative = flow_of(data, negative_id)
    derivation = negative["derivation"]
    source = (derivation["sourceFlowId"], derivation["sourceStepRef"])
    if source != (flow_id, occurrence_id):
        raise ValueError(f"{negative_id}: negative case has the wrong source occurrence")
    rejection = step_of(negative, f"{negative_id}#reject")
    rejected_inputs = rejection["inputs"].copy()
    rejected_inputs.pop(AMOUNT)
    if rejected_inputs != step["inputs"] or rejection["route"]["id"] != step["route"]["id"]:
        raise ValueError(f"{negative_id}: negative request differs beyond the forbidden field")
    problem_paths = ("$.type", "$.code", "$.errors[0].pointer")
    problem = {
        path: rejection["assertions"][path]
        for path in problem_paths
        if path in rejection["assertions"]
    }
    prefix = flow["steps"][:flow["steps"].index(step)]
    return {
        "flowId": flow_id,
        "prerequisites": flow["dependsOnFlows"],
        "prefix": [row["occurrenceId"] for row in prefix],
        "request": select(step, "occurrenceId", "inputs", "actingRoleRef", "navigation", "status"),
        "operation": select(step["route"], "operationId", "method", "path"),
        "amount": amount,
        "detail": select(detail, "occurrenceId", "navigation", "actingRoleRef", "status")
        | select(detail["route"], "method", "path"),
        "rejection": {
            "flowId": negative_id,
            "derivation": derivation,
            "request": select(rejection, "occurrenceId", "inputs", "status"),
            "problem": problem,
            "obligations": obligations_of(data, negative, rejection),
        },
    }


def async_payment(data):
    flow = flow_of(data, "payment")
    accepted = one(
        (step for step in flow["steps"] if step["status"] == 202),
        "payment submission",
    )
    poll = accepted.get("asyncPoll")
    return {
        "flowId": flow["id"],
        "submission": select(accepted, "occurrenceId", "status", "actingRoleRef"),
        "completion": None if not poll or not poll["results"] else {
            "poll": poll,
            "confirmations": [
                select(step_of(flow, result["afterStepRef"]), "occurrenceId", "status")
                for result in poll["results"]
            ],
            "obligations": [
                row for row in obligations_of(data, flow, accepted)
                if row["assertion"]["kind"] == "poll"
            ],
        },
    }


def main():
    plan = json.load(sys.stdin)
    if plan["kind"] != "AcceptancePlan" or "schemaVersion" in plan:
        raise ValueError("Expected current AcceptancePlan shape")
    data = plan["data"]
    if sys.argv[1:] == ["procurement"]:
        scenarios = [
            signing_scenario(data, flow_id)
            for flow_id in ("direct-order", "order-from-quotation")
        ]
    elif sys.argv[1:] == ["async-payment"]:
        scenarios = [async_payment(data)]
    else:
        raise ValueError("Select procurement or async-payment")
    json.dump({"source": plan["source"], "scenarios": scenarios}, sys.stdout)


if __name__ == "__main__":
    main()
