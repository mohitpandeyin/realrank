export const maxProfilePhotoSourceMB = 3;
export const maxProfilePhotoSourceBytes = maxProfilePhotoSourceMB * 1024 * 1024;
export const maxProfilePhotoBytes = 1024 * 1024;
export const maxStoredProfilePhotoBytes = 200 * 1024;
export const profilePhotoSize = 400;
export const profilePhotoTypes = ["image/jpeg", "image/png", "image/webp"];

export function profilePhotoKey(id: string, version: string) {
  return `profile/${id}/${version}.webp`;
}

export function profilePhotoUrl(id: string, key: string | null) {
  const version = key?.match(/\/([\da-f-]{36})\.webp$/)?.[1];
  return version && key === profilePhotoKey(id, version)
    ? `/api/profile/photo/${id}/${version}`
    : undefined;
}
