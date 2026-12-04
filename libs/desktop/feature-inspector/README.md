# desktop-feature-inspector

Selecting a node opens its type, context and business name above the field list.
Expand a field to inspect its meaning, provenance and any derivation formula.
Modeled business constraints follow the fields. Fulfillment requests show their
completion conditions, confirmation evidence, breach conditions and remedies.
Other nodes show any related fulfillment rules. Source clauses and notes appear
at the bottom when present.

`RightInspector` reads the `DomainGraph` and the current selection. When the
workbench supplies editing actions, users can rename the node inline, lock a
request field as an input or ask the modeling assistant to revise its CEL
formula. Use the role badge on the canvas node to change its responsible role.
