export function uploadPrefix(userId: string) {
  return `uploads/${userId}/`;
}

export function isOwnedUploadKey(key: unknown, userId: string) {
  const prefix = uploadPrefix(userId);
  return typeof key === "string" &&
    key.startsWith(prefix) &&
    /^[A-Za-z0-9_-]{21}$/.test(key.slice(prefix.length));
}
