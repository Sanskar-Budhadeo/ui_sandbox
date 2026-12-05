import { Capacitor } from '@capacitor/core';

/** True only when running inside the Capacitor native shell (iOS/Android app). */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/** True for any web browser (mobile Chrome/Safari, desktop, PWA). */
export const isWebBrowser = (): boolean => !Capacitor.isNativePlatform();
