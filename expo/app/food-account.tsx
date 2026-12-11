import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from "react-native";

import { Field, Group, PasswordField, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getFoodAccount, setFoodAccount } from "@/lib/food-share";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** The person's own Open Food Facts account, used only when they share a food. */
export default function FoodAccountScreen() {
  const header = useHeader();
  const router = useRouter();
  const toast = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    getFoodAccount().then((a) => {
      if (!a) return;
      setUsername(a.username);
      setPassword(a.password);
      setSaved(true);
    });
  }, []);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/foods");
  };

  const save = async () => {
    const name = username.trim();
    if (!name || !password) {
      setProblem("Enter your Open Food Facts username and password.");
      return;
    }
    if (name.includes("@")) {
      setProblem("Open Food Facts wants your username here, not your email address.");
      return;
    }
    await setFoodAccount({ username: name, password });
    toast.show({ message: "Account saved on this phone", symbol: "checkmark.circle.fill" });
    leave();
  };

  const remove = async () => {
    await setFoodAccount(null);
    toast.show({ message: "Account removed from this phone" });
    leave();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Open Food Facts" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        <Text className="px-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
          Open Food Facts asks for an account before it accepts a new food. It is free and separate from your Cairn account. You only need it to share foods publicly.
        </Text>
        <Group footer={problem || "Kept in this phone's secure storage and sent only to Open Food Facts when you share a food. Cairn checks it the first time you share."}>
          <Field label="Username" value={username} onChangeText={(t) => { setUsername(t); setProblem(""); }} placeholder="Not your email" autoCapitalize="none" autoCorrect={false} />
          <PasswordField label="Password" value={password} onChangeText={(t) => { setPassword(t); setProblem(""); }} placeholder="Password" />
        </Group>
        <View className="gap-item">
          <Button className="min-h-[56px] rounded-card" onPress={save}>
            Save account
          </Button>
          <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={() => Linking.openURL("https://world.openfoodfacts.org/cgi/user.pl")}>
            Create a free account
          </Button>
          {saved ? (
            <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={remove}>
              Remove account from this phone
            </Button>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
