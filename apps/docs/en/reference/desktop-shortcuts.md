---
title: Desktop Workbench & Keyboard Shortcuts
description: Keyboard shortcuts and direct-manipulation controls for view switching, AI turn review (Keep/Revert), and canvas navigation in the desktop workbench.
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

## Global & View Switching

| Shortcut                    | Action                  | Notes                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Cmd/Ctrl+O`                | Open Local Project      | Select a local workspace folder containing `.evidence/` from the start screen.                                                                                                                                                                                                                                                                            |
| `Cmd/Ctrl+1`                | Open Total Ledger       | Filter by all objects, evidence, or bound APIs; toggle technical columns and export CSV.                                                                                                                                                                                                                                                                  |
| `Alt+1`                     | Return to Canvas        | Switch directly back to the canvas from the ledger, diagnostics, or delivery views.                                                                                                                                                                                                                                                                       |
| `Cmd/Ctrl+2`                | Open Diagnostics        | Inspect non-blocking FM health probes across four dimensions, key-data gaps, and breach alerts; jump to cards or launch What-If.                                                                                                                                                                                                                          |
| `Cmd/Ctrl+3`                | Open Business Flows     | Browse stories, acceptance coverage, play simulations, and launch What-If hypotheses.                                                                                                                                                                                                                                                                     |
| `Alt+D`                     | Open Delivery Center    | Review projected OpenAPI endpoints, story-by-story flow bindings, context boundaries, negative examples, and stage gates.                                                                                                                                                                                                                                 |
| `Shift+D`                   | Toggle Engineering Lens | Overlay context boundaries, stability tiers (core skeleton / domain policy / volatile edge), unisolated link navigation, and cardinalities, and switch the right rail to the Chain Step Drawer (Forward / Negative Cases / Contract tabs; switch between Built-in Stub and real backend, press `Cmd/Ctrl+Enter` to run up to the step, or reset session). |
| `Cmd/Ctrl+I` / `Cmd/Ctrl+\` | Toggle Right Rail       | Collapse or expand the right-hand inspector rail.                                                                                                                                                                                                                                                                                                         |
| `Alt+X`                     | Toggle Problems Panel   | Slide the bottom diagnostics and problems panel in or out.                                                                                                                                                                                                                                                                                                |
| `Cmd/Ctrl+,`                | Open settings           | Configure shared delivery and acceptance in an open workspace. The dashboard opens AI, CLI assistant, and local preferences.                                                                                                                                                                                                                              |
| `Cmd/Ctrl+K`                | Command Palette         | Search workbench actions or jump directly to any business entity.                                                                                                                                                                                                                                                                                         |

## AI Collaboration, Review & Persistence

| Shortcut                          | Action                            | Notes                                                                                         |
| --------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------- |
| `/`                               | Ask AI About Selection            | Opens the side composer bound to the currently selected cards or edge.                        |
| `Cmd/Ctrl+Shift+K`                | Selection Chat / Canvas Command   | Opens selection chat when objects are selected, or the single-line canvas command when empty. |
| `Cmd/Ctrl+Enter`                  | Keep AI Turn                      | Accepts the pending turn as one undoable edit and flushes it to persistence.                  |
| `Cmd/Ctrl+Backspace`              | Revert AI Turn                    | Discards the entire pending turn and restores the pre-turn snapshot.                          |
| `Esc`                             | Dismiss Overlay / Clear Highlight | Closes active AI panels/modals or clears active flow playback highlights.                     |
| `Cmd/Ctrl+S`                      | Flush Edits & Sync Drafts         | Immediately drains pending disk writes and refreshes delivery drafts.                         |
| `Cmd/Ctrl+Shift+R`                | Re-Run Model Checks               | Manually triggers sensors and static consistency checks.                                      |
| `Cmd/Ctrl+Z`                      | Undo Kept Edit                    | Undoes the last kept AI turn or manual model edit.                                            |
| `Cmd/Ctrl+Shift+Z` / `Cmd/Ctrl+Y` | Redo Edit                         | Re-applies the last undone AI turn or manual model edit.                                      |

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
While an AI turn awaits Keep (`Cmd/Ctrl+Enter`) or Revert (`Cmd/Ctrl+Backspace`), manual canvas edits, the ledger, and the delivery center remain paused until the turn is settled.
:::
