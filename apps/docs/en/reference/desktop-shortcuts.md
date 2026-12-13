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
| `Cmd/Ctrl+1`                | Toggle the ledger                      | Open or close the ledger dialog. Filter entities, inspect technical columns or export a CSV.                          |
| `Alt+1`                     | Return to the canvas                   | Close the ledger.                                                                                                     |
| `Cmd/Ctrl+2` / `Alt+X`      | Toggle model diagnostics               | Open or close global model checks from either workbench view.                                                         |
| `Cmd/Ctrl+B`                | Toggle flow navigation                 | Show or hide the flow tree on the left.                                                                               |
| `Shift+D`                   | Toggle business and engineering lenses | Keep the canvas position, zoom and selection.                                                                         |
| `Cmd/Ctrl+E`                | Toggle the delivery sheet              | Review OpenAPI and Bruno acceptance. Select a blocker to open its step or assumption.                                 |
| `Cmd/Ctrl+I` / `Cmd/Ctrl+\` | Toggle the context panel               | Show or hide the script or engineering inspector on the right.                                                        |
| `Cmd/Ctrl+,`                | Open settings                          | Configure shared delivery and acceptance in a workspace. The dashboard opens AI, CLI assistant and local preferences. |
| `Cmd/Ctrl+K`                | Command palette                        | Search workbench actions or jump directly to a business object.                                                       |

## AI Collaboration, Review & Persistence

| Shortcut                                | Action                          | Notes                                                                            |
| --------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| `Cmd/Ctrl+L` / `/` / `Cmd/Ctrl+Shift+K` | Focus the floating AI input     | Open the conversation and type in the context of the current selection or story. |
| `Esc`                                   | Return to the current workspace | Close an active conversation or dialog, or clear the current canvas selection.   |
| `Cmd/Ctrl+S`                            | Flush edits and sync drafts     | Immediately drain pending disk writes and refresh delivery drafts.               |
| `Cmd/Ctrl+Shift+R`                      | Rerun model checks              | Manually trigger sensors and static consistency checks.                          |
| `Cmd/Ctrl+Z`                            | Undo kept edit                  | Undo the last kept AI turn or manual model edit.                                 |
| `Cmd/Ctrl+Shift+Z` / `Cmd/Ctrl+Y`       | Redo edit                       | Reapply the last undone AI turn or manual model edit.                            |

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
