/**
 * Restart the app after a setting that only takes effect on a fresh start.
 * The process plugin's relaunch only closes the app on Android, so the TV
 * asks its player plugin to start a new copy instead.
 */
import { invoke } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { isAndroid } from '../utils/platform';

export async function restartApp(): Promise<void> {
  if (isAndroid) {
    await invoke('restart_app');
    return;
  }
  await relaunch();
}
