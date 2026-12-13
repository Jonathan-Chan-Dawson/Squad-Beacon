export const foregroundSupported = false;
export async function allowSharing():Promise<never> {
 throw new Error("Share from the mobile app.");
}
export async function sharingPoint():Promise<{latitude:number;longitude:number;captured_at:string}> {
 return allowSharing();
}
export async function stopDeviceLocation() {}
export async function enablePush() {
  throw new Error(
    "Push notifications require the mobile app on a physical device.",
  );
}
export async function clearPush() {}
