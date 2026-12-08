# evidence-delivery-pipeline

Node-only workspace delivery orchestration. Composes OpenAPI releases and
acceptance suites, resolves workspace settings, and plans, verifies, or
atomically commits outputs. Also owns workspace scaffolding, navigation
metadata, and managed GitHub workflow generation. Used by CLI and desktop
services; renderers use `evidence-acceptance-compiler` instead.
