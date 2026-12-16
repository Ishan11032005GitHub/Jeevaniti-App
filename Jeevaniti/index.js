import React from "react";
import { registerRootComponent } from "expo";
import App from "./App";
import { CrashBoundary, installCrashHandler } from "./crash";
installCrashHandler();
function Root() {
  return <CrashBoundary><App /></CrashBoundary>;
}
registerRootComponent(Root);
