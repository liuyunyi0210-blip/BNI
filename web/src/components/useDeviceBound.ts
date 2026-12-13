"use client";

import { useEffect, useState } from "react";
import {
  DEVICE_BIND_CHANGE_EVENT,
  DEVICE_EDIT_TOKEN_KEY,
  isDeviceBoundLocally,
} from "../lib/device-bind";

/** 這支手機是否已有現場綁定憑證（localStorage）。首屏先當未綁定，避免 SSR／hydration 誤藏。 */
export function useDeviceBound() {
  const [bound, setBound] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function refresh() {
      setBound(isDeviceBoundLocally());
      setReady(true);
    }
    refresh();
    function onStorage(event: StorageEvent) {
      if (event.key && event.key !== DEVICE_EDIT_TOKEN_KEY) return;
      refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    window.addEventListener(DEVICE_BIND_CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(DEVICE_BIND_CHANGE_EVENT, refresh);
    };
  }, []);

  return { bound, ready };
}
