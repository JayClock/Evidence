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

| Shortcut                    | Action                      | Notes                                                                                                                 |
| --------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `Cmd/Ctrl+O`                | Open local project          | Select a local workspace folder containing `.evidence/` from the start screen.                                        |
| `Cmd/Ctrl+1`                | Toggle total ledger         | Switch between the engineering graph and the ledger. The ledger supports filters, technical columns and CSV export.   |
| `Alt+1`                     | Return to engineering graph | Leave the ledger and return to the engineering graph.                                                                 |
| `Cmd/Ctrl+2` / `Alt+X`      | Toggle model diagnostics    | Expand or fold diagnostics below the engineering stage.                                                               |
| `Cmd/Ctrl+3`                | Toggle review sidebar       | Show or hide the review inbox, story tree and acceptance progress.                                                    |
| `Shift+D`                   | Enter engineering mode      | Keep the selected step and object while opening node contracts, CEL or chained API debugging.                         |
| `Alt+D`                     | Enter delivery mode         | Review OpenAPI changes, Bruno flows and excluded acceptance steps. Select a gap to return to business review.         |
| `Cmd/Ctrl+I` / `Cmd/Ctrl+\` | Toggle companion canvas     | Show or hide the companion canvas in business review.                                                                 |
| `Cmd/Ctrl+,`                | Open settings               | Configure shared delivery and acceptance in a workspace. The dashboard opens AI, CLI assistant and local preferences. |
| `Cmd/Ctrl+K`                | Command palette             | Search workbench actions or jump directly to a business object.                                                       |

## AI Collaboration, Review & Persistence

| Shortcut                          | Action                          | Notes                                                                          |
| --------------------------------- | ------------------------------- | ------------------------------------------------------------------------------ |
| `/` / `Cmd/Ctrl+Shift+K`          | Focus the inline composer       | Enter a command in the context of the current canvas selection or story.       |
| `Cmd/Ctrl+L`                      | Toggle the conversation         | Expand or fold the inline thread.                                              |
| `Esc`                             | Return to the current workspace | Close an active conversation or dialog, or clear the current canvas selection. |
| `Cmd/Ctrl+S`                      | Flush edits and sync drafts     | Immediately drain pending disk writes and refresh delivery drafts.             |
| `Cmd/Ctrl+Shift+R`                | Rerun model checks              | Manually trigger sensors and static consistency checks.                        |
| `Cmd/Ctrl+Z`                      | Undo kept edit                  | Undo the last kept AI turn or manual model edit.                               |
| `Cmd/Ctrl+Shift+Z` / `Cmd/Ctrl+Y` | Redo edit                       | Reapply the last undone AI turn or manual model edit.                          |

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
