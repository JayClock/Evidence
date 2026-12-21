# Story feature

Nx project: `desktop-feature-story`; package: `@evidence/desktop-feature-story`.

`useStoryPlayback` loads model facts and recorded step narration for the selected
flow. Steps without narration display prose derived from their facts. `StoryDrawer` presents the script, What-If sandbox
and entity inspector alongside the structural canvas. Playback advances, fork
navigation and manual step selection update the same editor cursor.

```tsx
const playback = useStoryPlayback({
  api: desktopApi.story,
  rootPath,
  revision,
  document,
  enabled: selectedFlowId !== null && surface === 'canvas',
  flowId: selectedFlowId,
  stepSequence: activeFlowStep,
  onPositionChange,
});
```

The port is `EvidenceStoryApi` from `desktop-contracts/story`. Production code
never reads `window.evidenceAPI`; tests can supply a plain scripted port. Agent
DTOs come from its browser-safe entry, not the Node runtime. Renderer fixtures
are shared through `desktop-testing`.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-story
```
