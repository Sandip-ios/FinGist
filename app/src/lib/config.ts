import Constants from 'expo-constants';
import { Platform } from 'react-native';

interface Extra {
  apiUrl?: string;
  websiteUrl?: string;
  privacyUrl?: string;
  termsUrl?: string;
  supportEmail?: string;
  iosAppStoreId?: string;
  eas?: { projectId?: string };
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** App settings from app.json → expo.extra (edit there, not here). */
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'https://fingist-api.fingist-sandip.workers.dev',
  websiteUrl: extra.websiteUrl ?? '',
  privacyUrl: extra.privacyUrl ?? '',
  termsUrl: extra.termsUrl ?? '',
  supportEmail: extra.supportEmail ?? '',
  iosAppStoreId: extra.iosAppStoreId ?? '',
  androidPackage: Constants.expoConfig?.android?.package ?? 'com.sandippatel.fingist',
  projectId: extra.eas?.projectId ?? (Constants.easConfig as { projectId?: string } | undefined)?.projectId,
  version: Constants.expoConfig?.version ?? '1.0.0',
};

/** This app's page in the App Store / Google Play (the website on other platforms). */
export function storeUrl(): string {
  if (Platform.OS === 'ios' && config.iosAppStoreId) return `https://apps.apple.com/app/id${config.iosAppStoreId}`;
  if (Platform.OS === 'android') return `https://play.google.com/store/apps/details?id=${config.androidPackage}`;
  return config.websiteUrl;
}
