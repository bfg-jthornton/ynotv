/**
 * First-run performance profile for Android TV.
 *
 * Older and low-memory TVs (for example a 2015 Bravia on Android 7 with
 * 1.5 GB) stutter and can run out of graphics memory with the glass effects,
 * so on the first launch the Optimization switches are turned on for them.
 * It runs once; anything changed later in Settings → Optimization is kept.
 */
import { useSettingsStore } from '../stores/settingsStore';
import { isAndroid } from '../utils/platform';

const APPLIED_KEY = 'ynotv.androidPerformanceProfile';

/** Android major version from the user agent, or null when not Android. */
export function androidMajorVersion(userAgent: string): number | null {
  const match = /Android (\d+)/i.exec(userAgent);
  return match ? Number(match[1]) : null;
}

/**
 * Low-end means 2 GB of RAM or less (Chrome reports it rounded, so a 1.5 GB
 * TV reads as 1 or 2) or Android older than 9, which marks a TV from 2018 or
 * earlier.
 */
export function isLowEndTv(userAgent: string, deviceMemoryGb: number | undefined): boolean {
  const version = androidMajorVersion(userAgent);
  if (version === null) return false;
  return (deviceMemoryGb !== undefined && deviceMemoryGb <= 2) || version < 9;
}

function applyLowEndProfile(): void {
  const s = useSettingsStore.getState();
  s.setDisableThemeBackdropBlur(true);
  s.setFlatChrome(true);
  s.setDisableEpgTransitions(true);
  s.setEpgReduceGpuLayers(true);
  s.setEpgDisableChannelFade(true);
}

export function installAndroidPerformanceProfile(): void {
  if (!isAndroid) return;
  document.documentElement.classList.add('platform-android');

  try {
    if (localStorage.getItem(APPLIED_KEY)) return;
  } catch {
    return;
  }

  const run = () => {
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const lowEnd = isLowEndTv(navigator.userAgent, deviceMemory);
    if (lowEnd) applyLowEndProfile();
    try {
      localStorage.setItem(APPLIED_KEY, lowEnd ? 'low-end' : 'standard');
    } catch {
      // Not remembered: the check simply runs again next launch.
    }
  };

  // Wait for the saved settings to load, or they would overwrite these.
  if (useSettingsStore.getState().layoutSettingsLoaded) {
    run();
    return;
  }
  const unsubscribe = useSettingsStore.subscribe((state) => {
    if (!state.layoutSettingsLoaded) return;
    unsubscribe();
    run();
  });
}
