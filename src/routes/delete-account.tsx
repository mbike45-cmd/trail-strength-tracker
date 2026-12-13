import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Contact, LegalPage, Section } from "@/components/legal-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Delete your Cairn account";
const DESCRIPTION =
  "How to delete your Cairn account and what is removed, in the app or on this page.";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: DeleteAccount,
});

function DeleteAccount() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password)
      return setMessage("Enter the email address and password of your Cairn account.");
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error || !data.session)
        return setMessage("That email address and password don't match a Cairn account.");
      // The same operation the phone app's Delete account button calls; it removes only the signed-in caller.
      const response = await fetch("/api/public/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (!response.ok)
        return setMessage("Your account couldn't be deleted. Try again in a moment.");
      setDone(true);
      setPassword("");
    } catch {
      setMessage("Your account couldn't be deleted. Check your connection and try again.");
    } finally {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      setBusy(false);
    }
  };

  return (
    <LegalPage
      title="Delete your Cairn account"
      intro={
        <p>
          You can delete your account for the Cairn app at any time, in the app or right here. It
          takes effect straight away.
        </p>
      }
    >
      <Section title="In the app">
        <ol>
          <li>Open Cairn and go to Account.</li>
          <li>Tap Delete account.</li>
          <li>Tap Delete for good.</li>
        </ol>
      </Section>

      <Section title="On this page">
        {done ? (
          <p role="status" className="border-border bg-muted rounded-md border px-4 py-3">
            Your account is deleted. Your email address and password have been removed from Cairn.
          </p>
        ) : (
          <form onSubmit={submit} className="grid max-w-sm gap-3">
            <p>
              Sign in to confirm the account is yours. It is deleted as soon as you press the
              button.
            </p>
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {message ? (
              <p role="alert" className="text-destructive text-sm">
                {message}
              </p>
            ) : null}
            <Button type="submit" variant="destructive" disabled={busy}>
              {busy ? "Deleting…" : "Delete my account for good"}
            </Button>
            <p className="text-muted-foreground text-sm">
              Forgot your password? Open Cairn, choose "Forgot password?" on the sign-in screen, set
              a new one, then come back here.
            </p>
          </form>
        )}
      </Section>

      <Section title="What is deleted">
        <ul>
          <li>
            Your email address and your password, removed from Cairn's servers straight away.
            Nothing is kept afterwards.
          </li>
        </ul>
      </Section>

      <Section title="What is not on our servers">
        <p>
          Your workouts, meals, My foods and suggested weeks were never uploaded; they live only on
          your phone. To remove them, delete the app or clear its storage in Android's settings.
          Foods you chose to publish to Open Food Facts stay there under your Open Food Facts
          account, which is separate from Cairn.
        </p>
        <p>
          More detail is in the <Link to="/privacy">privacy policy</Link>.
        </p>
      </Section>

      <Contact />
    </LegalPage>
  );
}
