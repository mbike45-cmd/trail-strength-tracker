import { TurboModuleRegistry } from "react-native";
import type * as HealthConnectModule from "react-native-health-connect";

// Null wherever the phone's health store is not part of the app (iPhone, the browser): screens show it as unavailable.
export const HealthConnect: typeof HealthConnectModule | null = TurboModuleRegistry?.get("HealthConnect") ? require("react-native-health-connect") : null;
