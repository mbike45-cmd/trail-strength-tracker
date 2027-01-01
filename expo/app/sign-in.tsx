import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, PasswordField, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { sendPasswordReset } from "@/lib/password-reset";
import { getAccessToken, signIn, signUp } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

export default function SignInScreen() {
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async () => {
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setMessage("Enter your email address.");
    if (password.length < 8) return setMessage("Use a password of at least 8 characters.");
    setBusy(true);
    setMessage("");
    try {
      if (creating) await signUp(address, password);
      else await signIn(address, password);
      if (await getAccessToken()) router.back();
      else setMessage("Check your email for a link to confirm your account, then sign in here.");
      if (creating) setCreating(false);
    } catch {
      setMessage(
        creating
          ? "That account couldn't be created. If you already have one, sign in instead."
          : "That email and password don't match an account.",
      );
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setMessage("Enter your email address first, then tap Forgot password.");
    setBusy(true);
    setMessage("");
    try {
      await sendPasswordReset(address);
      setMessage(`If ${address} has an account, a reset link is on its way. Open it, set a new password, then sign in here.`);
    } catch {
      setMessage("The reset email couldn't be sent. Check your connection and try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: creating ? "Create account" : "Sign in" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.item }}
      >
        <Text className="px-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
          An account is only needed for the AI training week, meal ideas and recipes. Logging works without one.
        </Text>
        <Group>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
          />
          <PasswordField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            textContentType={creating ? "newPassword" : "password"}
            autoComplete={creating ? "new-password" : "current-password"}
            onSubmitEditing={submit}
          />
        </Group>
        {message ? <Text className="px-inset text-[15px] text-foreground">{message}</Text> : null}
        <View className="mt-item gap-stack">
          <Button className="min-h-[56px] rounded-card" disabled={busy} style={{ opacity: busy ? 0.5 : 1 }} onPress={submit}>
            {busy ? "One moment…" : creating ? "Create account" : "Sign in"}
          </Button>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setCreating(!creating);
              setMessage("");
            }}
            className="min-h-[44px] items-center justify-center active:opacity-60"
          >
            <Text className="text-[17px] text-primary">{creating ? "I already have an account" : "Create an account"}</Text>
          </Pressable>
          {creating ? null : (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={forgot}
              className="min-h-[44px] items-center justify-center active:opacity-60"
            >
              <Text className="text-[17px] text-primary">Forgot password?</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
