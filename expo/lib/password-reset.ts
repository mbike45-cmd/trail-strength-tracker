import { supabase } from "@/integrations/supabase/client";

import { apiBaseUrl } from "./lovable-api";

/** Emails a reset link that opens the web page where a new password is set. */
export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${apiBaseUrl().replace(/\/$/, "")}/reset-password`,
  });
  if (error) throw error;
}
