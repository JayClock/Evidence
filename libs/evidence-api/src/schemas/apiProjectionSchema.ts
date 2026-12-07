/** Embedded contract; keep its bytes synchronized with schemas/api-projection.schema.json. */
export const API_PROJECTION_SCHEMA_TEXT = String.raw`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://evidence.local/api-snapshot/v14/api-projection.schema.json",
  "type": "object",
  "$defs": {
    "routePurpose": { "enum": ["sign", "read", "request", "confirm", "open", "propose", "compensate", "escalate"] },
    "hypermediaFormat": { "enum": ["hal", "hal-forms"] },
    "capabilityField": {
      "type": "object",
      "required": ["name", "label", "meaning", "valueType", "required"],
      "properties": {
        "name": {"type": "string"}, "label": {"type": "string"}, "meaning": {"type": "string"},
        "valueType": {"type": "string"}, "required": {"type": "boolean"}
      }
    },
    "capability": {
      "type": "object",
      "required": ["roleRef", "roleKey", "roleKind", "operation", "label", "description", "inputs", "outputs", "errors", "idempotency", "bindings"],
      "properties": {
        "roleRef": {"type": "string"}, "roleKey": {"type": "string"}, "roleKind": {"enum": ["domain", "third_party"]},
        "operation": {"type": "string"}, "label": {"type": "string"}, "description": {"type": "string"},
        "inputs": {"type": "array", "items": {"$ref": "#/$defs/capabilityField"}},
        "outputs": {"type": "array", "minItems": 1, "items": {"$ref": "#/$defs/capabilityField"}},
        "errors": {"type": "array", "items": {
          "type": "object", "required": ["code", "label", "httpStatus", "retryable"],
          "properties": {"code": {"type": "string"}, "label": {"type": "string"}, "httpStatus": {"enum": [409,422,502,503]}, "retryable": {"type": "boolean"}}
        }},
        "idempotency": {"enum": ["none", "natural-key", "idempotency-key"]},
        "bindings": {"type": "array", "minItems": 1, "items": {
          "type": "object", "required": ["attribute", "output", "required"],
          "properties": {"attribute": {"type": "string"}, "output": {"type": "string"}, "required": {"type": "boolean"}}
        }}
      }
    },
    "affordance": {
      "type": "object",
      "required": [
        "sourceRouteId", "targetRouteId", "rel", "templateKey", "title",
        "target", "contentType", "properties"
      ],
      "properties": {
        "sourceRouteId": { "type": "string" },
        "targetRouteId": { "type": "string" },
        "rel": { "type": "string", "pattern": "^ev:[a-z0-9-]+$" },
        "templateKey": { "type": "string", "pattern": "^[a-z0-9-]+$" },
        "title": { "type": "string" },
        "target": { "type": "string", "pattern": "^/" },
        "contentType": { "const": "application/json" },
        "properties": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["name", "prompt", "required"],
            "properties": {
              "name": { "type": "string" },
              "prompt": { "type": "string" },
              "required": { "type": "boolean" },
              "type": { "enum": ["number", "date"] }
            },
            "additionalProperties": false
          }
        },
        "breachBranch": { "$ref": "#/$defs/breachBranch" }
      },
      "additionalProperties": false
    },
    "networkNode": {
      "type": "object",
      "required": ["id", "kind", "contextRef", "label", "allowedRoleRefs", "isEntrypoint", "reachable", "pruned"],
      "properties": {
        "id": { "type": "string" },
        "kind": { "enum": ["route", "capability"] },
        "entityRef": { "type": "string" },
        "contextRef": { "type": "string" },
        "label": { "type": "string" },
        "method": { "enum": ["GET", "POST"] },
        "path": { "type": "string", "pattern": "^/" },
        "purpose": { "$ref": "#/$defs/routePurpose" },
        "exposure": { "enum": ["internal", "external"] },
        "allowedRoleRefs": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
        "isEntrypoint": { "type": "boolean" },
        "reachable": { "type": "boolean" },
        "pruned": { "type": "boolean" }
      },
      "if": { "properties": { "kind": { "const": "route" } } },
      "then": { "required": ["entityRef", "method", "path", "purpose", "exposure"] },
      "additionalProperties": false
    },
    "networkEdge": {
      "type": "object",
      "required": ["id", "sourceId", "targetId", "rel", "layer", "allowedRoleRefs", "brokenByOverlay"],
      "properties": {
        "id": { "type": "string" },
        "sourceId": { "type": "string" },
        "targetId": { "type": "string" },
        "sourceEntityRef": { "type": "string" },
        "targetEntityRef": { "type": "string" },
        "rel": { "type": "string", "pattern": "^(self|ev:[a-z0-9-]+)$" },
        "layer": { "enum": ["transition", "breach", "navigation", "reference", "capability"] },
        "allowedRoleRefs": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
        "brokenByOverlay": { "type": "boolean" },
        "affordance": { "$ref": "#/$defs/affordance" }
      },
      "if": { "properties": { "layer": { "enum": ["transition", "breach"] } } },
      "then": { "required": ["affordance"] },
      "else": { "not": { "required": ["affordance"] } },
      "additionalProperties": false
    },
    "breachBranch": {
      "type": "object",
      "required": ["kind", "relationshipRef", "breachedRequestRef"],
      "properties": {
        "kind": { "enum": ["breach_compensation", "escalation"] },
        "relationshipRef": { "type": "string" },
        "breachedRequestRef": { "type": "string" },
        "condition": { "type": "string" },
        "remedyKind": { "type": "string" }
      },
      "if": { "properties": { "kind": { "const": "escalation" } } },
      "then": { "required": ["remedyKind"] },
      "else": { "not": { "required": ["remedyKind"] } },
      "additionalProperties": false
    }
  },
  "required": [
    "schemaVersion",
    "apiId",
    "mode",
    "modelId",
    "modelName",
    "modelVersion",
    "routes",
    "hypermediaFormat",
    "hypermedia",
    "affordances",
    "network",
    "contexts",
    "links",
    "openapi",
    "limitations",
    "diagnostics",
    "digests"
  ],
  "properties": {
    "schemaVersion": {
      "const": "14.0"
    },
    "apiId": {
      "type": "string",
      "minLength": 1
    },
    "mode": {
      "const": "draft"
    },
    "modelId": {
      "type": "string"
    },
    "modelName": {
      "type": "string"
    },
    "modelVersion": {
      "type": "string"
    },
    "routes": {
      "type": "array",
      "items": {
        "type": "object",
        "required": [
          "id",
          "operationId",
          "contextRef",
          "namingId",
          "entityKey",
          "method",
          "purpose",
          "capabilities",
          "path",
          "entityRef",
          "fields",
          "derived",
          "stamped",
          "serviceIds",
          "responses",
          "shape",
          "itemPath",
          "allowedPartyRoleRefs",
          "exposure",
          "outputFields",
          "rules",
          "responseShape",
          "parameterEntityRefs"
        ],
        "properties": {
          "id": {
            "type": "string"
          },
          "contextRef": { "type": "string", "minLength": 1 },
          "namingId": { "type": "string" },
          "entityKey": { "type": "string" },
          "operationId": {
            "type": "string"
          },
          "purpose": { "$ref": "#/$defs/routePurpose" },
          "method": {
            "enum": [
              "GET",
              "POST"
            ]
          },
          "path": {
            "type": "string",
            "pattern": "^/"
          },
          "entityRef": {
            "type": "string"
          },
          "breachBranch": { "$ref": "#/$defs/breachBranch" },
          "uniquenessScope": {
            "type": "object",
            "required": ["parentEntityRefs", "entityRef", "conflictStatus", "conflictCode"],
            "properties": {
              "parentEntityRefs": { "type": "array", "items": { "type": "string" } },
              "entityRef": { "type": "string" },
              "conflictStatus": { "const": 409 },
              "conflictCode": { "const": "state.conflict" }
            },
            "additionalProperties": false
          },
          "lineageRefs": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
          "causalPredecessors": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
          "cacheContract": {
            "type": "object",
            "required": ["cacheControl", "vary", "supportsEtag"],
            "properties": {
              "cacheControl": { "const": "private, no-cache" },
              "vary": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
              "supportsEtag": { "type": "boolean" }
            },
            "additionalProperties": false
          },
          "fields": {
            "type": "array"
          },
          "derived": {
            "type": "array"
          },
          "capabilities": {"type": "array", "items": {"$ref": "#/$defs/capability"}},
          "serviceValues": { "type": "array" },
          "serviceIds": { "type": "array" },
          "operation": {
            "type": "object",
            "required": ["guards", "derivations", "invariants", "completions", "breaches"],
            "additionalProperties": { "type": "array", "items": { "type": "string" } }
          },
          "stamped": {
            "type": "array"
          },
          "responses": {
            "type": "array"
          },
          "shape": {
            "enum": [
              "singleton",
              "collection"
            ]
          },
          "itemPath": {
            "type": "string",
            "pattern": "^/"
          },
          "allowedCallbackRoleRefs": {
            "type": "array",
            "minItems": 1,
            "uniqueItems": true,
            "items": { "type": "string", "minLength": 1 }
          },
          "allowedPartyRoleRefs": {
            "type": "array",
            "uniqueItems": true,
            "items": {
              "type": "string"
            }
          },
          "exposure": {
            "enum": [
              "external",
              "internal"
            ]
          },
          "outputFields": {
            "type": "array"
          },
          "rules": {
            "type": "array"
          },
          "responseShape": {
            "enum": [
              "item",
              "collection"
            ]
          },
          "parameterEntityRefs": {
            "type": "object",
            "additionalProperties": {
              "type": "string"
            }
          }
        }
      }
    },
    "hypermediaFormat": { "$ref": "#/$defs/hypermediaFormat" },
    "hypermedia": {
      "type": "array",
      "items": {
        "type": "object",
        "required": [
          "sourceRouteId",
          "targetRouteId",
          "rel",
          "href",
          "templated",
          "cardinality"
        ],
        "properties": {
          "sourceRouteId": {
            "type": "string"
          },
          "targetRouteId": {
            "type": "string"
          },
          "rel": {
            "type": "string",
            "pattern": "^(self|ev:[a-z0-9-]+)$"
          },
          "href": {
            "type": "string"
          },
          "templated": {
            "type": "boolean"
          },
          "cardinality": { "enum": ["single", "many"] },
          "name": { "type": "string" }
        },
        "additionalProperties": false
      }
    },
    "affordances": {
      "type": "array",
      "items": { "$ref": "#/$defs/affordance" }
    },
    "network": {
      "type": "object",
      "required": ["nodes", "edges", "clusters", "entrypoints", "prunedEdges", "breachDeclarations", "roleLabels"],
      "properties": {
        "nodes": { "type": "array", "items": { "$ref": "#/$defs/networkNode" } },
        "edges": { "type": "array", "items": { "$ref": "#/$defs/networkEdge" } },
        "prunedEdges": { "type": "array", "items": { "$ref": "#/$defs/networkEdge" } },
        "entrypoints": { "type": "array", "uniqueItems": true, "items": { "type": "string" } },
        "clusters": { "type": "array", "items": {
          "type": "object", "required": ["contextRef", "nodeIds"],
          "properties": {
            "contextRef": { "type": "string" },
            "nodeIds": { "type": "array", "uniqueItems": true, "items": { "type": "string" } }
          },
          "additionalProperties": false
        } },
        "breachDeclarations": { "type": "array", "items": {
          "type": "object", "required": ["id", "requestRef", "outcomeRef", "label"],
          "properties": {
            "id": { "type": "string" }, "requestRef": { "type": "string" },
            "outcomeRef": { "type": "string" }, "label": { "type": "string" }
          },
          "additionalProperties": false
        } },
        "roleLabels": { "type": "object", "additionalProperties": { "type": "string" } }
      },
      "additionalProperties": false
    },
    "contexts": {
      "type": "array",
      "items": {
        "type": "object",
        "required": [
          "id",
          "kind",
          "routePrefixes",
          "routes"
        ],
        "properties": {
          "id": {
            "type": "string"
          },
          "kind": { "enum": ["channel", "fulfillment", "domain", "capability"] },
          "routePrefixes": {
            "type": "array",
            "uniqueItems": true,
            "items": {
              "type": "string",
              "pattern": "^/"
            }
          },
          "routes": {
            "type": "array",
            "uniqueItems": true,
            "items": {
              "type": "string"
            }
          }
        },
        "not": {
          "required": [
            "lane"
          ]
        }
      }
    },
    "links": {
      "type": "array",
      "items": {
        "type": "object"
      }
    },
    "openapi": {
      "type": "object",
      "required": [
        "openapi",
        "info",
        "paths",
        "components"
      ],
      "properties": {
        "openapi": {
          "const": "3.1.0"
        },
        "info": {
          "type": "object"
        },
        "paths": {
          "type": "object"
        },
        "components": {
          "type": "object"
        }
      }
    },
    "limitations": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "diagnostics": {
      "type": "array",
      "items": {
        "type": "object",
        "required": [
          "code",
          "severity",
          "message"
        ],
        "properties": {
          "code": {
            "type": "string"
          },
          "severity": {
            "enum": [
              "error",
              "gap",
              "warning"
            ]
          },
          "message": {
            "type": "string"
          }
        }
      }
    },
    "digests": {
      "type": "object",
      "required": [
        "model"
      ],
      "properties": {
        "model": {
          "type": "string",
          "pattern": "^sha256:[a-f0-9]{64}$"
        },
        "checkReport": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
`;

export const API_PROJECTION_SCHEMA: Record<string, unknown> = JSON.parse(
  API_PROJECTION_SCHEMA_TEXT,
);
