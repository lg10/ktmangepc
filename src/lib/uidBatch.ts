export const UID_LENGTH = 16;

/** 仅保留 16 进制字符、统一转为大写并截断至 16 位 */
export function sanitizeUidInput(raw: string): string {
  return raw
    .replace(/[^0-9a-fA-F]/g, "")
    .toUpperCase()
    .slice(0, UID_LENGTH);
}

export function isValidUid(uid: string): boolean {
  return /^[0-9A-F]{16}$/.test(uid);
}
