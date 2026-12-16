// Registers this phone for booking updates and session reminders.
// Needs an EAS projectId (app.json → extra.eas.projectId) in real builds; silently skips otherwise.
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import * as Store from "expo-secure-store";
import { request } from "./Consult";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function registerPush(token) {
  try {
    if (!token || !Device.isDevice) return null;
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync("default", { name: "Bookings", importance: Notifications.AndroidImportance.HIGH });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId || Constants?.easConfig?.projectId;
    if (!projectId) return null;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    if ((await Store.getItemAsync("pushSent")) === data + token.slice(-8)) return data;
    await request("pushToken", { token: data, platform: Platform.OS }, token);
    await Store.setItemAsync("pushSent", data + token.slice(-8));
    return data;
  } catch {
    return null;
  }
}

// Tapping a notification about a booking opens My bookings.
export function onPushOpen(visit) {
  try {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const to = r?.notification?.request?.content?.data?.open;
      if (typeof to === "string" && to.startsWith("/")) visit?.(to);
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
