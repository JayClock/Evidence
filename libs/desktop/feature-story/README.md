# Story feature

Nx project: `desktop-feature-story`; package: `@evidence/desktop-feature-story`.

`useStoryPlayback` loads model facts and recorded step narration for the selected
flow listed in the workspace snapshot, without waiting for delivery analysis.
Steps without narration display prose derived from their facts. `StoryDrawer` presents the script, What-If sandbox
and entity inspector alongside the structural canvas. Playback advances, fork
navigation and manual step selection update the same editor cursor.

```tsx
const playback = useStoryPlayback({
  api: desktopApi.story,
  handle,
  rootPath,
  revision,
  document,
  flows,
  enabled: selectedFlowId !== null && surface === 'canvas',
  flowId: selectedFlowId,
  stepSequence: activeFlowStep,
  onPositionChange,
});
```

The editor's `QueryClientProvider` supplies the cache for the `EvidenceStoryApi`
port. Pass the active workspace handle and revision for each read. The editor
calls `useStoryQueryScope` to release each revision's cache when its workspace
closes, disconnects, or changes revision. Renderer fixtures are shared through
`desktop-testing`.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-story
```
