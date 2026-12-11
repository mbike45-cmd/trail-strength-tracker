import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, PasswordField, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";
import { readable } from "@/lib/layout";
import { passwordChangeProblem } from "@/lib/password";
import { space } from "@/lib/theme";

export default function ChangePasswordScreen() {
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async () => {
    const problem = passwordChangeProblem(current, next);
    if (problem) return setMessage(problem);
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      toast.show({ message: "Password changed" });
      router.back();
    } catch {
      setMessage("Your password couldn't be changed. Check your current password and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Change password" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.item }}
      >
        <Group>
          <PasswordField
            label="Current"
            value={current}
            onChangeText={setCurrent}
            placeholder="Current password"
            textContentType="password"
            autoComplete="current-password"
          />
          <PasswordField
            label="New"
            value={next}
            onChangeText={setNext}
            placeholder="At least 8 characters"
            textContentType="newPassword"
            autoComplete="new-password"
            onSubmitEditing={submit}
          />
        </Group>
        {message ? <Text className="px-inset text-[15px] text-foreground">{message}</Text> : null}
        <Button className="mt-item min-h-[56px] rounded-card" disabled={busy} style={{ opacity: busy ? 0.5 : 1 }} onPress={submit}>
          {busy ? "One moment…" : "Change password"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
