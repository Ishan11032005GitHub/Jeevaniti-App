jest.mock("./india-places",()=>({states:require("./india-states.json"),manifest:{full:true},loadPlaces:jest.fn(async()=>[])}));
jest.mock("@shopify/checkout-sheet-kit",()=>({ShopifyCheckoutSheet:class {addEventListener(){return {remove(){}}} present(){}}}),{virtual:true});
jest.mock("react-native-razorpay", () => ({open:jest.fn()}), {virtual:true});
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "Gradient" }));
jest.mock("react-native-webview", () => ({ WebView: "Embedded" }));
jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null, setItemAsync: jest.fn(async()=>{}), deleteItemAsync: jest.fn(async()=>{}) }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Icon" }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaProvider: "Provider", SafeAreaView: "Safe" }));
import React from "react";
import { act, create } from "react-test-renderer";
import { Text, Alert } from "react-native";
import App from "./App";
import { DRISHTI, allowed } from "./routes";

test("Drishti host is allowed exactly, not all of onrender.com", () => {
  expect(allowed(DRISHTI)).toBe(true);
  expect(allowed("https://evil.onrender.com/")).toBe(false);
  expect(allowed("https://drishti-2oe9.onrender.com.evil.com/")).toBe(false);
});

test("V1.6: rotating hero, Drishti AI, OTP register/sign-in/reset, delete account", async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  const calls = [];
  global.fetch = async (url, init) => {
    const route = url.split("/api/")[1];
    const body = init?.body ? JSON.parse(init.body) : {};
    calls.push([route, body]);
    const data =
      route === "reviews" ? { rows: [], total: 0 }
      : route === "app" ? { people: require("./directory.json").map((p) => ({ ...p, slots: ["2099-01-01T16:30"], fee: 999 })), hidden: [], studio: { auth: { otp: true } }, readings: {}, auth: { otp: true } }
      : route === "otpSend" ? { sent: true, devCode: "123456" }
      : route === "auth" || route === "otpLogin" ? { token: "demo" }
      : route === "resetPassword" ? { ok: true }
      : route === "deleteAccount" ? { ok: true }
      : route === "mine" ? { user: { name: "Test" }, bookings: [] }
      : { products: [] };
    return { ok: true, text: async () => "", json: async () => data };
  };
  let app;
  await act(async () => { app = create(<App />); });
  const flat = (c) => [c].flat().map((x) => (x && typeof x === "object" ? flat(x.props?.children) : x ?? "")).join("");
  const all = () => app.root.findAllByType(Text).map((n) => flat(n.props.children)).join(" ");
  const press = async (label) => {
    const p = app.root.findAll((n) => typeof n.props.onPress === "function").reverse()
      .find((el) => el.findAllByType(Text).some((x) => [x.props.children].flat().join("").includes(label)));
    if (!p) throw Error("No button: " + label + "\n" + all().slice(0, 1500));
    await act(async () => { p.props.onPress(); });
  };
  const fill = async (label, value) => act(async () => app.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onChangeText)[0].props.onChangeText(value));
  const close = async () => act(async () => { app.root.findAll((n) => n.props.accessibilityLabel === "Close" && typeof n.props.onPress === "function")[0].props.onPress(); });

  await press("English");
  // Rotating hero word
  expect(all()).toContain("Curious about your Career?");
  await act(async () => { jest.advanceTimersByTime(2000); });
  expect(all()).toContain("Curious about your Relationship?");
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(all()).toContain("Curious about your Family Issue?");

  // Drishti AI opens inside the app
  await press("Talk to Drishti AI");
  expect(app.root.findByType("Embedded").props.source.uri).toBe(DRISHTI);
  expect(all()).toContain("Drishti AI");
  await close();

  // Register with SMS code
  await press("Profile");
  await press("Consultation account & bookings");
  await press("Create an account");
  await fill("Name", "Test");
  await fill("Mobile number", "90000 00000");
  await fill("Password · 8+ characters", "test-only");
  await press("Send code");
  expect(calls.find((c) => c[0] === "otpSend")[1]).toEqual({ phone: "9000000000", purpose: "register" });
  expect(all()).toContain("Test mode code: 123456");
  expect(all()).toContain("Resend code in 30s");
  await fill("6-digit code", "12a3456");
  await press("Register");
  expect(calls.find((c) => c[0] === "auth")[1]).toMatchObject({ register: true, otp: "123456", phone: "9000000000" });

  // Signed in → privacy + delete account
  expect(all()).toContain("Account & privacy");
  await press("Delete my account");
  await fill("Enter your password to confirm", "test-only");
  const alert = jest.spyOn(Alert, "alert").mockImplementation((title, msg, buttons) => buttons?.find((b) => b.style === "destructive")?.onPress());
  await press("Delete permanently");
  expect(calls.find((c) => c[0] === "deleteAccount")[1]).toEqual({ password: "test-only" });
  alert.mockRestore();

  // Signed out: SMS sign-in and forgot password
  await press("Sign in with SMS code instead");
  await fill("Mobile number", "9000000000");
  await press("Send code");
  await fill("6-digit code", "123456");
  await press("Sign in");
  expect(calls.find((c) => c[0] === "otpLogin")[1]).toEqual({ phone: "9000000000", otp: "123456" });
  await press("Sign out");
  await press("Forgot password?");
  await fill("Mobile number", "9000000000");
  await press("Send code");
  expect(calls.filter((c) => c[0] === "otpSend").pop()[1].purpose).toBe("reset");
  await fill("6-digit code", "123456");
  await fill("New password · 8+ characters", "new-pass-1");
  const ok = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await press("Set new password");
  expect(calls.find((c) => c[0] === "resetPassword")[1]).toEqual({ phone: "9000000000", otp: "123456", password: "new-pass-1" });
  expect(all()).toContain("Consultation sign in");
  ok.mockRestore();
  await act(async () => app.unmount());
  jest.useRealTimers();
});
