# desktop-feature-inspector

The selected node’s summary shows its type, context and business name.
**业务与权责** shows responsibilities, time windows, source clauses and notes.
**规则与字段** shows fields and their provenance, business constraints and
fulfillment rules. Requests also show the corresponding confirmation evidence
and any modeled compensation requests or terminal remedies.

`RightInspector` reads the `DomainGraph` and the current selection. When the
workbench supplies editing actions, users can rename the node inline, change
its responsible role or lock a request field as an input. Expand a field to
inspect its CEL formula and ask the modeling assistant to revise it.
