/**
 * Capacitor native facade — single place for platform APIs
 */

import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { App } from "@capacitor/app";
import { Keyboard } from "@capacitor/keyboard";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function getPlatform(): "ios" | "android" | "web" {
  return Capacitor.getPlatform() as "ios" | "android" | "web";
}

export function isIOS(): boolean {
  return Capacitor.getPlatform() === "ios";
}

export function isAndroid(): boolean {
  return Capacitor.getPlatform() === "android";
}

export async function setStatusBarLight(lightBackground = true): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: lightBackground ? Style.Light : Style.Dark });
    if (isAndroid()) {
      await StatusBar.setBackgroundColor({
        color: lightBackground ? "#ffffff" : "#1a1a1a",
      });
    }
  } catch (e) {
    console.warn("[native] status bar:", e);
  }
}

export async function hideSplash(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await SplashScreen.hide();
  } catch (e) {
    console.warn("[native] splash:", e);
  }
}

export async function hapticLight(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // haptics optional
  }
}

export async function hapticSuccess(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {
      // ignore
    }
  }
}

export type NativeCleanup = () => void;

/**
 * Initialize native plugins. Returns cleanup for listeners.
 */
export async function initNativeApp(
  onDeepLink?: (path: string) => void
): Promise<NativeCleanup> {
  if (!isNativeApp()) {
    return () => {};
  }

  document.documentElement.classList.add("native-app");
  document.body.classList.add("native-app");

  await setStatusBarLight(true);
  await hideSplash();

  if (isIOS()) {
    Keyboard.addListener("keyboardWillShow", () => {
      document.body.classList.add("keyboard-open");
    });
    Keyboard.addListener("keyboardWillHide", () => {
      document.body.classList.remove("keyboard-open");
    });
  }

  App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back();
    } else {
      App.exitApp();
    }
  });

  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const parsed = new URL(url);
      // butchershop://products/123 or https://host/products/123
      const path = parsed.pathname || parsed.host + parsed.pathname;
      const normalized = path.startsWith("/") ? path : `/${path}`;
      onDeepLink?.(normalized + (parsed.search || ""));
    } catch (e) {
      console.warn("[native] deep link parse failed:", url, e);
    }
  });

  return () => {
    App.removeAllListeners();
    Keyboard.removeAllListeners();
  };
}
