import { requireOptionalNativeModule } from "expo";
import type * as CameraModule from "expo-camera";

// Null wherever the camera is not part of the app (the browser, an install from before scanning was added): the scan screen says so and takes a typed number.
export const Camera: typeof CameraModule | null = requireOptionalNativeModule("ExpoCamera") ? require("expo-camera") : null;
