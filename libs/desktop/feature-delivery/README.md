# Delivery feature

The Nx project `desktop-feature-delivery` builds `@evidence/desktop-feature-delivery`.

Owns the delivery hub, story browser and capability gaps, incremental diff panel and preview hook.
Preview revision guards and the opening baseline survive closing and reopening the dialog. The application supplies persisted artifact status.

```tsx
const delivery = useDeliveryHub(desktopApi.projects, rootPath, session, baseDocument);
// The editor passes the sync result only if it matches the current revision.
return <DeliverySheet hub={delivery} sync={currentSyncResult} {...presentationProps} />;
```

The hook reads the current model through `deliveryLivePreview`. The browser
links primary stories, breach branches, domain lifecycles and read stories to
their published operations, HAL relations, OpenAPI and compiled Bruno steps.
Editing a reader promotes the scenario to `authored`. Removing a reader
adds a 403 assertion and keeps at least one allowed reader.
The gap list is limited to active entities. Deletion previews dependencies and
optional domain cleanup before dispatching a single undoable `delete_stories`.
The diff uses `release/openapi.json` when available and the opening model
before the first publication.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-delivery
```
