# Story feature

Nx project: `desktop-feature-story`; package: `@evidence-poc/desktop-feature-story`.

`DomainStoryStage` lays out each story by contract, participating role and step.
It shares the `useStoryPlayback` controller with `StoryDrawer` and `StoryPlayerBar`
for step selection, branches and What-If previews. The application shell handles
requests to reveal a document on the structural canvas.

```tsx
const playback = useStoryPlayback({
  api: desktopApi.story,
  rootPath,
  document,
  enabled: storyOpen && surface === 'canvas',
});
```

The port is `EvidenceStoryApi` from `desktop-contracts/story`. Production code
never reads `window.evidenceAPI`; tests can supply a plain scripted port. Agent
DTOs come from its browser-safe entry, not the Node runtime. Renderer fixtures
are shared through `desktop-testing`.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-story
```
