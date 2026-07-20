import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  initNativeApp,
  isNativeApp,
  getPlatform,
  isIOS,
  isAndroid,
} from "@/native";

/**
 * Initialize Capacitor plugins for native mobile apps.
 * Call once inside a Router so deep links can navigate.
 */
export function useCapacitorInit() {
  const navigate = useNavigate();

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    initNativeApp((path) => {
      navigate(path);
    }).then((fn) => {
      cleanup = fn;
    });

    return () => {
      cleanup?.();
    };
  }, [navigate]);
}

export { isNativeApp, getPlatform, isIOS, isAndroid };
