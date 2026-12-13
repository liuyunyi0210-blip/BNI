/** 與 MyGroup／媒合台共用的本機綁定憑證 key。 */
export const DEVICE_EDIT_TOKEN_KEY = "bni-submission-edit-token-v1";

/** 同頁綁定後通知導覽／入口卡立刻隱藏。 */
export const DEVICE_BIND_CHANGE_EVENT = "bni-device-bind-change";

export function readDeviceEditToken(): string {
  try {
    return String(localStorage.getItem(DEVICE_EDIT_TOKEN_KEY) || "")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return "";
  }
}

export function isDeviceBoundLocally(): boolean {
  return Boolean(readDeviceEditToken());
}

export function writeDeviceEditToken(token: string): void {
  const value = String(token || "")
    .replace(/\s+/g, " ")
    .trim();
  try {
    if (value) localStorage.setItem(DEVICE_EDIT_TOKEN_KEY, value);
    else localStorage.removeItem(DEVICE_EDIT_TOKEN_KEY);
  } catch {
    // ignore quota / private mode
  }
  try {
    window.dispatchEvent(new Event(DEVICE_BIND_CHANGE_EVENT));
  } catch {
    // ignore
  }
}
