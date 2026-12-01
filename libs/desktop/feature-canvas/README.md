# desktop-feature-canvas

The desktop studio renders model cards and their routed relationships in this
React viewport. The library also provides the legend, diagnostic markers,
edge and label geometry, category colours, card summaries and sensor-to-node
diagnostic index.

It owns no IPC and no window state. The app hands it a `DomainModelDocument`
and a `DiagnosticIndex`, and provides live delivery routes through
`LiveApiProvider`; the library only draws them.
