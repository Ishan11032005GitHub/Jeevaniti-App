jest.mock("./india-places",()=>({
  states:require("./india-states.json"),
  manifest:{full:true},
  loadPlaces:jest.fn(async code=>code==="07"?[["Delhi",28.6139,77.209,"","New Delhi,Dilli","seed-Delhi"]]:[]),
}));
const mockSheetPresent=jest.fn().mockResolvedValue(undefined);
const mockSheetEvents={};
jest.mock("@shopify/checkout-sheet-kit",()=>({ShopifyCheckoutSheet:class {addEventListener(name,callback){mockSheetEvents[name]=callback;return {remove(){delete mockSheetEvents[name]}}} present(url){return mockSheetPresent(url)}}}),{virtual:true});
jest.mock("react-native-razorpay", () => ({open:jest.fn()}), {virtual:true});
jest.mock("expo-linear-gradient", () => ({ LinearGradient: "Gradient" }));
import React from "react";
import { act, create } from "react-test-renderer";
import { Text, Pressable, TextInput, Linking } from "react-native";
import App from "./App";

jest.mock("react-native-webview", () => ({ WebView: "Embedded" }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => null,
  setItemAsync: jest.fn(),
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Icon" }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: "Provider",
  SafeAreaView: "Safe",
}));
test("onboarding, consultation, profile, calculator, shopping and Hindi", async () => {
  const browser=jest.spyOn(Linking,"openURL").mockResolvedValue(undefined);
  global.fetch = async (url) => ({
    ok: true,
    text: async () => "",
    json: async () =>
      url.endsWith("/api/reviews")?{rows:[],total:0}:url.endsWith("/api/app")
        ? {
            people: require("./directory.json").map((p) => ({
              ...p,
              slots: ["2099-01-01T16:30"],
              fee: 999,
            })),
            hidden: [],
            studio: {
              offer: {
                code: "TEST10",
                en: "Shop deal",
                end: Date.now() + 86400000,
              },
            },
            readings: {},
          }
        : url.endsWith("/api/auth")
          ? { token: "demo" }
          : url.endsWith("/api/mine")
            ? { user: { name: "Test" }, bookings: [] }
            : {
                products: [
                  {
                    images:[1,2,3,4].map(i=>({src:"https://example.org/"+i})),
                    handle: "gem",
                    title: "Gem",
                    variants: [
                      {
                        id: 123,
                        title: "Default Title",
                        available: true,
                        price: 250,
                      },
                    ],
                  },
                ],
              },
  });
  let app;
  await act(async () => {
    app = create(<App />);
  });
  const press = async (label) => {
    const p = app.root
      .findAll((n) => typeof n.props.onPress === "function")
      .reverse()
      .find((el) =>
        el
          .findAllByType("Text")
          .some((t) => [t.props.children].flat().join("").includes(label)),
      );
    if (!p)
      throw Error(
        label +
          app.root
            .findAllByType("Text")
            .map((n) => n.props.children)
            .flat()
            .join(" ")
            .slice(-400),
      );
    await act(async () => {
      p.props.onPress();
    });
  };
  await press("English");
  expect(app.root.findAllByProps({testID:"horoscope-section"}).length).toBe(0);
  const header = app.root.findByProps({testID: "app-header"});
  const logo = header.findByProps({accessibilityLabel:"जीवननीति"});
  expect(header.props.style.height).toBe(72);
  expect(logo.props.style.height).toBe(62);
  expect(logo.props.style.width).toBeLessThanOrEqual(186);
  expect(logo.props.style.height).toBeLessThan(header.props.style.height);

  const close = async () =>
    act(async () => {
      app.root
        .findAll(
          (n) =>
            n.props.accessibilityLabel === "Close" &&
            typeof n.props.onPress === "function",
        )[0]
        .props.onPress();
    });
  await press("How do I book");
  await press("16:30");
  await press("Create an account");
  await close();
  await press("Gem");
  await act(async()=>app.root.findByProps({accessibilityLabel:"Photo 4"}).props.onPress());
  await press("Write a review");
  await act(async()=>app.root.findByProps({accessibilityLabel:"5 stars"}).props.onPress());
  await press("Cancel");
  await press("Buy now");
  expect(app.root.findByProps({testID:"checkout-screen"})).toBeTruthy();
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await press("Continue to secure checkout");
  expect(mockSheetPresent).toHaveBeenCalledWith("https://jeevaniti.com/cart/123:1?discount=TEST10&attributes%5Bjeevaniti_order_source%5D=mobile_app");
  expect(browser).not.toHaveBeenCalledWith(expect.stringContaining("/cart/"));
  await act(async()=>mockSheetEvents.close());
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await close();
  await close();
  await press("View profile");
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await press("Book consultation");
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await press("4:30 PM");
  await press("Create an account");
  const fill = async (label, value) =>
    act(async () =>
      app.root
        .findAll(
          (n) => n.props.accessibilityLabel === label && n.props.onChangeText,
        )[0]
        .props.onChangeText(value),
    );
  await fill("Name", "Test");
  await fill("Mobile number", "9000000000");
  await fill("Password · 8+ characters", "test-only");
  await press("Register");
  await fill("Topic for the consultation", "Career");
  await press("Video call");
  expect(app.root.findAll(n=>n.props.disabled===true&&typeof n.props.onPress==="function"&&n.findAllByType(Text).some(t=>String(t.props.children).includes("Book & Pay"))).length).toBeGreaterThan(0);
  expect(
    app.root
      .findAllByType("Text")
      .map((n) => n.props.children)
      .join(" "),
  ).toContain("In-app payment is not connected yet");
  await close();
  await press("Generate Kundali");
  const pick = async label => act(async()=>app.root.findAll(n=>n.props.accessibilityLabel===label&&typeof n.props.onPress==="function")[0].props.onPress());
  await pick("Date of birth");
  await pick("Year 1996");
  await pick("Month Aug");
  await pick("Day 24");
  await press("Confirm date");
  await pick("Birth time");
  await pick("Hour 11");
  await pick("Minute 45");
  await pick("AM / PM AM");
  await press("Confirm time");
  await pick("Birthplace");
  await pick("Delhi");
  await act(async()=>{ await new Promise(resolve=>setTimeout(resolve,70)); });
  await fill("Search birth city", "Delhi");
  await pick("Delhi");
  // The home tile with the same label sits behind the sheet; tap the form's button (first in tree).
  await act(async()=>app.root.findAll(n=>typeof n.props.onPress==="function"&&n.findAllByType("Text").some(x=>[x.props.children].flat().join("")==="Generate Kundali"))[0].props.onPress());
  expect(app.root.findAllByProps({testID:"dasha"}).length).toBeGreaterThan(0);
  expect(
    app.root
      .findAllByType("Text")
      .map((n) => n.props.children)
      .flat()
      .join(" "),
  ).toContain("Mula");
  await close();
  await press("Daily horoscope");
  expect(app.root.findAllByProps({testID:"horoscope-section"}).length).toBeGreaterThan(0);
  await press("Aries");
  await press("Refresh horoscope");
  await close();
  await press("Profile");
  await press("Contact support");
  await press("Send an enquiry");
  expect(app.root.findByType("Embedded").props.source.uri).toContain(
    "/pages/contact",
  );
  await close();
  await press("Privacy policy");
  expect(app.root.findByType("Embedded").props.source.uri).toContain(
    "/policies/privacy-policy",
  );
  await close();
  await press("Shopify login");
  expect(app.root.findByType("Embedded").props.source.uri).toContain(
    "/account/login",
  );
  await close();
  await act(async () => {
    app.root.findAll((n) => n.props.onChangeText)[0].props.onChangeText("Test");
  });
  await press("Save profile");
  expect(
    app.root
      .findAllByType("Text")
      .map((n) => n.props.children)
      .flat()
      .join(" "),
  ).toContain("Test");
  await press("Numbers");
  await act(async () => {
    app.root
      .findAll((n) => n.props.onChangeText)[0]
      .props.onChangeText("24081996");
  });
  await press("Calculate");
  expect(
    app.root
      .findAllByType("Text")
      .map((n) => n.props.children)
      .flat()
      .join(" "),
  ).toContain("Expression");
  await press("Shop");
  await press("Gem");
  await press("Buy now");
  expect(app.root.findByProps({testID:"checkout-screen"})).toBeTruthy();
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await press("Continue to secure checkout");
  expect(mockSheetPresent).toHaveBeenLastCalledWith("https://jeevaniti.com/cart/123:1?discount=TEST10&attributes%5Bjeevaniti_order_source%5D=mobile_app");
  await act(async()=>mockSheetEvents.close());
  expect(app.root.findAllByType("Embedded")).toHaveLength(0);
  await close();
  await press("Add to cart");
  await press("+");
  await press("Continue to checkout");
  await press("Continue to secure checkout");
  expect(mockSheetPresent).toHaveBeenLastCalledWith("https://jeevaniti.com/cart/123:2?discount=TEST10&attributes%5Bjeevaniti_order_source%5D=mobile_app");
  expect(browser).not.toHaveBeenCalledWith(expect.stringContaining("/cart/"));
  await act(async()=>mockSheetEvents.close());
  await close();
  await press("हिन्दी");
  await press("होम");
  expect(
    app.root
      .findAllByType("Text")
      .map((n) => n.props.children)
      .flat()
      .join(" "),
  ).toContain("नमस्ते");
  await act(async () => app.unmount());
  browser.mockRestore();
});
