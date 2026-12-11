import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

// Where the password-reset email sent from the phone app lands. Public: the link itself carries the recovery session.
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset your Cairn password" }, { name: "robots", content: "noindex" }] }),
  component: ResetPassword,
});

const MIN_PASSWORD = 8;

function ResetPassword() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Only a recovery link may set a password here: read the type before the client clears the hash.
    const isRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    if (!isRecovery) {
      setState("invalid");
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setState((s) => (s === "checking" ? "ready" : s));
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setState((s) => (s !== "checking" ? s : current.session ? "ready" : "invalid"));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) return setMessage(`Use a password of at least ${MIN_PASSWORD} characters.`);
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage("Your password couldn't be changed. Ask for a new reset link in the app and try again.");
    await supabase.auth.signOut();
    setState("done");
  };

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-foreground text-xl font-semibold">Reset your Cairn password</h1>
        {state === "checking" ? <p className="text-muted-foreground mt-2 text-sm">Checking your link…</p> : null}
        {state === "invalid" ? (
          <p className="text-muted-foreground mt-2 text-sm">
            This reset link has expired or was already used. Open Cairn, choose "Forgot password?" on the sign-in
            screen and use the newest email.
          </p>
        ) : null}
        {state === "done" ? (
          <p className="text-muted-foreground mt-2 text-sm">
            Your password is changed. Go back to Cairn and sign in with the new one.
          </p>
        ) : null}
        {state === "ready" ? (
          <form onSubmit={submit} className="mt-4 grid gap-3">
            <Label htmlFor="new-password">New password</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                id="new-password"
                type={shown ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={() => setShown(!shown)}>
                {shown ? "Hide" : "Show"}
              </Button>
            </div>
            {message ? <p className="text-foreground text-sm">{message}</p> : null}
            <Button type="submit" disabled={busy}>
              {busy ? "One moment…" : "Set new password"}
            </Button>
          </form>
        ) : null}
      </div>
    </main>
  );
}
