export const DEPLOYMENT_OVERLAY_SCHEMA_TEXT = String.raw`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://evidence.local/deployment-overlay/v1",
  "type": "object",
  "required": ["schemaVersion", "units"],
  "additionalProperties": false,
  "$defs": {
    "unitId": { "type": "string", "maxLength": 255, "pattern": "^(?!deployment-topology\\.json$)[a-z0-9]+(?:[.-][a-z0-9]+)*$", "not": { "pattern": "^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\\.|$)" } },
    "references": { "type": "array", "uniqueItems": true, "items": { "type": "string", "minLength": 1 } }
  },
  "properties": {
    "schemaVersion": { "const": "1.0" },
    "defaultUnit": { "$ref": "#/$defs/unitId" },
    "units": {
      "type": "array", "minItems": 1,
      "items": {
        "type": "object", "required": ["id"], "additionalProperties": false,
        "properties": {
          "id": { "$ref": "#/$defs/unitId" },
          "label": { "type": "string", "minLength": 1 },
          "includeContexts": { "$ref": "#/$defs/references" },
          "includeRoutes": { "$ref": "#/$defs/references" }
        }
      }
    }
  }
}
`;
