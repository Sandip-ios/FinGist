import { Dimensions, Platform, useWindowDimensions, type ViewStyle } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

/**
 * Tablets: the app is a centred reading column (like a large phone) so cards don't stretch across a wide
 * screen. Phones are unaffected (they are narrower than the column).
 */
export const MAX_COLUMN = 680;

/** Centred column style, used by the main screen and the full-screen sheets. */
export const COLUMN: ViewStyle = { flex: 1, width: '100%', maxWidth: MAX_COLUMN, alignSelf: 'center' };

/** A tablet by the Android rule: the screen's shorter side is at least 600 dp. */
export const isTabletSize = (w: number, h: number) => Math.min(w, h) >= 600;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const tablet = isTabletSize(width, height);
  return { width, height, tablet, columnW: Math.min(width, MAX_COLUMN) };
}

/**
 * Phones stay in portrait; tablets can rotate. iOS is iPhone-only and portrait-only in Info.plist, so this
 * is for Android, where the app is allowed to rotate and phones are locked here at start-up.
 */
export function setupOrientation(): void {
  if (Platform.OS !== 'android') return;
  const { width, height } = Dimensions.get('screen');
  if (isTabletSize(width, height)) ScreenOrientation.unlockAsync().catch(() => {});
  else ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
}
