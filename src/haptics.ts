import { Haptics, ImpactStyle } from '@capacitor/haptics';

let enabled = true;

export function setHapticsEnabled(value: boolean): void {
  enabled = value;
}

export function triggerHaptic(kind: 'light' | 'medium' | 'heavy'): void {
  if (!enabled) return;

  const style =
    kind === 'heavy'
      ? ImpactStyle.Heavy
      : kind === 'medium'
        ? ImpactStyle.Medium
        : ImpactStyle.Light;

  Haptics.impact({ style }).catch(() => {
    // Fallback to Web Vibration API on mobile browsers
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms = kind === 'heavy' ? 35 : kind === 'medium' ? 18 : 8;
      navigator.vibrate(ms);
    }
  });
}
