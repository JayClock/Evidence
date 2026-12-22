import { app } from 'electron';
import { updateElectronApp } from 'update-electron-app';

export const autoUpdateDisabledByEnvironment = () =>
  process.env.EVIDENCE_DISABLE_AUTO_UPDATE !== undefined;

export function startAutoUpdates(enabled = true) {
  if (
    !app.isPackaged ||
    !enabled ||
    autoUpdateDisabledByEnvironment() ||
    process.platform === 'linux'
  )
    return;
  try {
    // The updater logs async autoUpdater errors (including unsigned macOS apps).
    const { stopUpdates } = updateElectronApp({
      repo: 'evidence-modeling/Evidence',
      logger: console,
    });
    app.once('will-quit', stopUpdates);
  } catch (error) {
    console.warn('Unable to initialize desktop updates', error);
  }
}
