import { app } from 'electron';
import { updateElectronApp } from 'update-electron-app';

export function startAutoUpdates() {
  if (
    !app.isPackaged ||
    process.env.EVIDENCE_DISABLE_AUTO_UPDATE ||
    process.platform === 'linux'
  )
    return;
  try {
    // The updater logs async autoUpdater errors (including unsigned macOS apps).
    const { stopUpdates } = updateElectronApp({
      repo: 'JayClock/Evidence',
      logger: console,
    });
    app.once('will-quit', stopUpdates);
  } catch (error) {
    console.warn('Unable to initialize desktop updates', error);
  }
}
