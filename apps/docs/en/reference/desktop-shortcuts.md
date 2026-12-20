---
title: Desktop Workbench & Keyboard Shortcuts
description: Keyboard shortcuts and direct-manipulation controls for view switching, AI turns, and canvas navigation in the desktop workbench.
docType: reference
nxProjects:
  - desktop
nxTargets:
  - desktop:typecheck
covers:
  - apps/desktop/src/renderer/state/useEditorShortcuts.ts
  - apps/desktop/src/renderer/state/commandRegistry.ts
---

# Desktop Workbench & Keyboard Shortcuts

In the tables below, `Cmd/Ctrl` refers to `Command (⌘)` on macOS and `Control (Ctrl)` on Windows and Linux. Canvas-local shortcuts require focus on the canvas pane.

Double-click a domain title to inspect the aggregate and its lifecycle. Press `Esc` or select the canvas breadcrumb to return to the workspace.

## Global & View Switching

| Shortcut                    | Action                                 | Notes                                                                                                                 |
| --------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `Cmd/Ctrl+O`                | Open local project                     | Select a local workspace folder containing `.evidence/` from the start screen.                                        |
| `Cmd/Ctrl+1`                | Entity ledger                          | Open or close the entity ledger. The companion graph toolbar also opens it.                                           |
| `Cmd/Ctrl+B`                | Toggle flow navigation                 | Show or hide the flow tree on the left.                                                                               |
| `Shift+D`                   | Toggle business and engineering lenses | Keep the selected field, reading position and graph viewport in the same step.                                        |
| `Cmd/Ctrl+E`                | Toggle the delivery center             | Review preflight checks, the OpenAPI contract, session changes, and Bruno acceptance.                                 |
| `Cmd/Ctrl+I` / `Cmd/Ctrl+\` | Toggle the companion graph             | Show or hide the graph on the right without leaving the central story.                                                |
| `Cmd/Ctrl+,`                | Open settings                          | Configure shared delivery and acceptance in a workspace. The dashboard opens AI, CLI assistant and local preferences. |
| `Cmd/Ctrl+K`                | Command palette                        | Find a flow, step or field directly, or run the search command to focus the left rail.                                |
| `←` / `→`                   | Previous or next step                  | Use in the story reading area. Trees and tab groups use their own arrow navigation.                                   |
| `Cmd/Ctrl+Enter`            | Run through the selected step          | Focus the positive run panel outside a text field. This sends requests to the selected environment.                   |

## AI Collaboration, Review & Persistence

| Shortcut                                | Action                          | Notes                                                                              |
| --------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------- |
| `Cmd/Ctrl+L` / `/` / `Cmd/Ctrl+Shift+K` | Focus the floating AI input     | Open the conversation and type in the context of the current selection or story.   |
| `Esc`                                   | Return to the current workspace | Close an active conversation or dialog, or clear the current canvas selection.     |
| `Cmd/Ctrl+S`                            | Flush edits and sync drafts     | Immediately drain pending disk writes and refresh delivery drafts.                 |
| `Cmd/Ctrl+Shift+R`                      | Rerun model checks              | Rerun model checks and refresh delivery readiness, just like the preflight action. |
| `Cmd/Ctrl+Z`                            | Undo kept edit                  | Undo the last kept AI turn or manual model edit.                                   |
| `Cmd/Ctrl+Shift+Z` / `Cmd/Ctrl+Y`       | Redo edit                       | Reapply the last undone AI turn or manual model edit.                              |

In the composer, press `Enter` to send or `Shift+Enter` for a new line. In **最近对话** or **选择讨论对象**, press `Esc` to return to the menu button. Press it again to collapse the conversation. Switching subjects keeps the draft unsent.

## Canvas Navigation & Direct Manipulation

| Gesture / Key                            | Behavior                                                                                 |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `Cmd/Ctrl+0` / `Shift+1` / `Shift+2`     | Reset zoom / Fit / Frame selection                                                       | Reset zoom to 100% / fit the entire model / zoom to the selected object. |
| Drag empty canvas / `Space+drag` / Wheel | Pan the canvas (left, middle, or right drag and two-finger scroll).                      |
| Pinch / `Cmd/Ctrl+wheel`                 | Zoom centered at the cursor.                                                             |
| Click card / `Cmd/Ctrl+click`            | Select an entity and highlight its causal chain; toggle multi-selection with `Cmd/Ctrl`. |
| Click a cardinality label                | Cycle relationship cardinality under Engineering Lens.                                   |
| `Delete` / `Backspace`                   | Delete a selected relationship when references allow it and no AI turn is pending.       |

::: tip Turn Review Lock
:::
