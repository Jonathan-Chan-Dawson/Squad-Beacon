import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import * as SecureStore from "expo-secure-store";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { rpc } from "@/src/shared/supabase";
const TASK = "beacon-temporary-location",
  KEY = "beacon-location-session",
  PUSH = "beacon-push-token";
// Retire tasks registered by an older binary without reading their samples.
TaskManager.defineTask(TASK, async () => { await stopDeviceLocation(); });
export const foregroundSupported = true;
export async function allowSharing() {
 if ((await Location.requestForegroundPermissionsAsync()).status !== "granted")
 throw new Error("Allow location while using the app to share.");
}
export async function sharingPoint() {
 if ((await Location.getForegroundPermissionsAsync()).status !== "granted") throw new Error("Location unavailable");
 const {coords,timestamp}=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
 return {latitude:Number(coords.latitude.toFixed(2)),longitude:Number(coords.longitude.toFixed(2)),captured_at:new Date(timestamp).toISOString()};
}
export async function stopDeviceLocation() {
  await SecureStore.deleteItemAsync(KEY);
  if (
    (await TaskManager.isAvailableAsync()) &&
    (await Location.hasStartedLocationUpdatesAsync(TASK))
  )
    await Location.stopLocationUpdatesAsync(TASK);
}
export async function enablePush() {
  if (!Device.isDevice)
    throw new Error("Use a physical phone for push notifications.");
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("default", {
      name: "Activities and reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  if ((await Notifications.requestPermissionsAsync()).status !== "granted")
    throw new Error("Notification permission was not granted.");
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId)
    throw new Error("Configure the EAS project ID before enabling push.");
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await rpc("register_push", { token });
  await SecureStore.setItemAsync(PUSH, token);
}
export async function clearPush() {
  const token = await SecureStore.getItemAsync(PUSH);
  if (token) {
    await rpc("unregister_push", { token });
    await SecureStore.deleteItemAsync(PUSH);
  }
}
