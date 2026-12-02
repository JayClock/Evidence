/** Embedded contract; keep its bytes synchronized with schemas/api.schema.json. */
export const API_SCHEMA_TEXT = String.raw`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://evidence.local/api-overlay/v6/api.schema.json",
  "type": "object",
  "properties": {
    "schemaVersion": { "const": "6.0" },
    "id": { "type": "string", "minLength": 1 },
    "hypermediaFormat": { "enum": ["hal", "hal-forms"] },
    "routes": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id"],
        "properties": {
          "id": { "type": "string", "minLength": 1 },
          "path": { "type": "string", "pattern": "^/[^?#\\s]*$" },
          "summary": { "type": "string", "minLength": 1 }
        },
        "additionalProperties": false
      }
    },
    "journeys": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id", "roleRef", "routeId"],
        "properties": {
          "id": { "type": "string", "minLength": 1 },
          "roleRef": { "type": "string", "minLength": 36, "maxLength": 36, "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$" },
          "routeId": { "type": "string", "minLength": 1 },
          "nextPossibleSteps": {
            "type": "array",
            "items": { "type": "string", "minLength": 1 },
            "uniqueItems": true
          }
        },
        "additionalProperties": false
      }
    }
  },
  "additionalProperties": false
}
`;

export const API_SCHEMA = JSON.parse(API_SCHEMA_TEXT) as Record<
  string,
  unknown
>;
