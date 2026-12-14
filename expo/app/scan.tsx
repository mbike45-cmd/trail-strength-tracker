import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { Camera } from "@/lib/camera";
import { lookupBarcode } from "@/lib/food-lookup";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { cleanBarcode, findSavedFood, savedAsFood } from "@/lib/meals";
import { useStore } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { scenery, space, useThemeColors } from "@/lib/theme";

type Status = { kind: "idle" } | { kind: "looking"; code: string } | { kind: "missing"; code: string } | { kind: "offline"; code: string };

/** The camera once the person has agreed to it; before that, why it is asked for. */
function Viewfinder({ camera, paused, onCode }: { camera: NonNullable<typeof Camera>; paused: boolean; onCode: (code: string) => void }) {
  const c = useThemeColors();
  const [permission, request] = camera.useCameraPermissions();
  if (!permission) return <View className="flex-1" />;
  if (permission.granted) {
    return (
      <View className="flex-1 overflow-hidden rounded-hero bg-black">
        <camera.CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }}
          onBarcodeScanned={paused ? undefined : (scan) => onCode(scan.data)}
        />
        <View pointerEvents="none" className="flex-1 items-center justify-center p-margin">
          <View className="w-full max-w-[320px] rounded-card" style={{ height: 150, borderWidth: 3, borderColor: scenery.sun }} />
          <Text className="mt-item text-center text-[15px] font-semibold" style={{ color: scenery.ink }}>
            Hold the barcode inside the frame
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View className="flex-1 items-center justify-center gap-item rounded-hero bg-card p-margin">
      <SymbolView {...symbolProps("camera")} size={40} tintColor={c.mutedForeground} />
      <Text className="text-center text-[22px] font-bold">Scan with your camera</Text>
      <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
        {permission.canAskAgain
          ? "Cairn uses the camera only to read the barcode on the pack. No photo is taken or kept."
          : "The camera is turned off for Cairn. Turn it on in Settings, or type the number under the barcode below."}
      </Text>
      <Button tone="meal" className="mt-stack min-h-[48px] self-stretch rounded-card" onPress={() => (permission.canAskAgain ? request() : Linking.openSettings())}>
        {permission.canAskAgain ? "Continue" : "Open Settings"}
      </Button>
    </View>
  );
}

export default function ScanScreen() {
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { myFoods } = useStore();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [typed, setTyped] = useState("");
  const [typedProblem, setTypedProblem] = useState("");
  // The camera reports the same barcode many times a second; one lookup at a time.
  const busy = useRef(false);

  const find = async (raw: string) => {
    const code = cleanBarcode(raw);
    if (!code || busy.current) return;
    // The person's own entry wins over the food database, and needs no connection.
    const mine = findSavedFood(myFoods, code);
    if (mine) {
      success();
      router.replace({ pathname: "/meal", params: { food: JSON.stringify(savedAsFood(mine)) } });
      return;
    }
    busy.current = true;
    setStatus({ kind: "looking", code });
    const result = await lookupBarcode(code);
    busy.current = false;
    if ("food" in result) {
      success();
      router.replace({ pathname: "/meal", params: { food: JSON.stringify(result.food) } });
    } else {
      setStatus({ kind: result.problem, code });
    }
  };

  const findTyped = () => {
    if (!cleanBarcode(typed)) {
      setTypedProblem("Type the 8 to 14 digits printed under the barcode.");
      return;
    }
    setTypedProblem("");
    find(typed);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Scan barcode" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, flexGrow: 1, padding: space.inset, paddingBottom: insets.bottom + space.inset, gap: space.inset }}
      >
        <View style={{ minHeight: 300, flex: 1 }}>
          {status.kind === "missing" || status.kind === "offline" ? (
            <View className="flex-1 items-center justify-center gap-item rounded-hero bg-card p-margin">
              <Text className="text-center text-[22px] font-bold">{status.kind === "missing" ? "Not in the food database" : "Couldn't look it up"}</Text>
              <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                {status.kind === "missing"
                  ? `Open Food Facts has nothing for ${status.code} yet. Add it to your foods once and Cairn will know it the next time you scan.`
                  : "The food database didn't answer. Check your connection and try again."}
              </Text>
              <Button tone="meal"
                className="mt-stack min-h-[48px] self-stretch rounded-card"
                onPress={() => (status.kind === "missing" ? router.replace({ pathname: "/food", params: { barcode: status.code, log: "1" } }) : find(status.code))}
              >
                {status.kind === "missing" ? "Add it to my foods" : "Try again"}
              </Button>
              {status.kind === "missing" ? (
                <Button variant="ghost" className="min-h-[48px] self-stretch rounded-card" onPress={() => router.replace({ pathname: "/meal", params: { barcode: status.code } })}>
                  Log it just this once
                </Button>
              ) : null}
              <Button variant="ghost" className="min-h-[48px] self-stretch rounded-card" onPress={() => setStatus({ kind: "idle" })}>
                Scan another
              </Button>
            </View>
          ) : Camera ? (
            <Viewfinder camera={Camera} paused={status.kind === "looking"} onCode={find} />
          ) : (
            <View className="flex-1 items-center justify-center gap-item rounded-hero bg-card p-margin">
              <SymbolView {...symbolProps("camera")} size={40} tintColor={c.mutedForeground} />
              <Text className="text-center text-[22px] font-bold">The camera isn't available here</Text>
              <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                Scanning works in the Cairn app on your phone. Here you can type the number printed under the barcode.
              </Text>
            </View>
          )}
        </View>
        {status.kind === "looking" ? (
          <Text className="text-center text-[15px] text-foreground">{`Looking up ${status.code}…`}</Text>
        ) : null}
        <Group title="Or type the number under the barcode" footer={typedProblem || "Foods are looked up in your own foods first, then in Open Food Facts, a free public database."}>
          <Field
            label="Barcode"
            value={typed}
            onChangeText={(t) => {
              setTyped(t);
              setTypedProblem("");
            }}
            placeholder="0 12345 67890 5"
            keyboardType="number-pad"
            returnKeyType="search"
            onSubmitEditing={findTyped}
          />
        </Group>
        <Button tone="meal" variant="tinted" className="min-h-[56px] rounded-card" disabled={status.kind === "looking"} onPress={findTyped}>
          Look up
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
