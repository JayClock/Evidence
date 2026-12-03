# Delivery feature

Nx project: `desktop-feature-delivery`; package: `@evidence-poc/desktop-feature-delivery`.

Owns the delivery hub, API candidate checklist, incremental diff panel and preview hook.
Preview revision guards and the opening baseline live for the editor lifetime,
not the dialog lifetime. The application supplies persisted artifact status.

```tsx
const delivery = useDeliveryHub(desktopApi.projects, rootPath, session, baseDocument);
// The editor passes the sync result only if it matches the current revision.
return <DeliveryHub hub={delivery} sync={currentSyncResult} {...presentationProps} />;
```

The hook reads the current model through `deliveryLivePreview`. A checkbox calls
`updateDeliverySelection`, which saves optional route IDs and regenerates the
validated context contracts in `.evidence/delivery/`. The diff compares the
selection with the published contract in `release/openapi.json`, falling back
to the opening model and selection before the first publication.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-delivery
```
