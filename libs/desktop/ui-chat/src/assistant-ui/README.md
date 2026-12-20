# Upstream assistant-ui components

These files come from the [official assistant-ui registry](https://r.assistant-ui.com/registry.json) (entry: `thread`, core version 0.15.37) and its shadcn dependencies. Each file records its registry URL. Fetch registry updates in a temporary directory, then reapply the local import rewrites and desktop-specific changes. Keep Evidence business logic outside this directory.

The older published `@assistant-ui/react-ui@0.2.1` package imports a hook removed from current `@assistant-ui/react`; the registry is the supported way to use the official Thread. The desktop reuses its existing Button, Dialog, Tooltip and class-name helper. The thread uses a height-constrained flex layout for the canvas popover, and reasoning uses the upstream `ghost` variant.

Local registry changes to reapply on update

- Import shared controls and theme tokens from `desktop-ui-kit`. The message viewport scrolls inside a flex container. `ThreadComposer` and `ThreadFollowupSuggestions` can mount elsewhere under the same `ExternalThreadProvider`.
- Use Chinese action names, loading announcements, reasoning labels and tool summaries. Expose Markdown download on each assistant reply and regeneration when the adapter supports it.
- Keep three message slots on `ThreadComponents` for the user message header, assistant message footer and assistant action bar. `ThreadComposer` accepts its own `ComposerExtra`, input labels and feedback. The runtime owns the draft, submission, IME handling and cancellation.
- In [follow-up suggestions](https://r.assistant-ui.com/follow-up-suggestions.json), retain `ThreadPrimitive.Suggestions` and `SuggestionPrimitive.Title`. In 0.15.37 the default `SuggestionPrimitive.Trigger` can send through the composer. Use a controlled Button that passes only the opaque local ID from `label` to the host. Keep `title` and `prompt` identical to the displayed question. The host checks scope, drafts, composition and availability before sending once.
- Keep voice message layouts, voice action bars and dictation controls out of the desktop thread. Show the attachment action only when the adapter supports attachments. Keep the focused composer ring and destructive stop button.
- Use labeled compact buttons in the assistant action bar and a single horizontally scrollable row of question buttons. The canvas supplies its own empty-thread welcome.
- Apply the host’s `canReloadMessage` to regeneration and to the upstream `Resume` and `RefreshRun` error actions. Keep the error message visible when replay is unavailable.
- Route every tool through `ThreadComponents.ToolCard` or the default card. Both use `ToolCardShell`, which replaces the registry's inline tool disclosure and approval form. It uses the desktop Radix collapsible and assistant-ui scroll lock. Pass `engineeringDetails` to offer a separate disclosure for the raw name, arguments, and result.
- Use `summarizeToolGroup` for domain progress and `toolResultNeedsAttention` to surface findings. Running groups and groups with new findings open automatically. The group animation uses Radix state attributes.
