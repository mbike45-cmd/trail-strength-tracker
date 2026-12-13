import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { APP_NAME, CONTACT_EMAIL } from "@/lib/site";

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border border-b">
        <nav className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 text-sm">
          <span className="truncate font-semibold">{APP_NAME}</span>
          <span className="flex shrink-0 gap-4">
            <Link
              to="/privacy"
              className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              activeProps={{ className: "text-foreground" }}
            >
              Privacy
            </Link>
            <Link
              to="/delete-account"
              className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              activeProps={{ className: "text-foreground" }}
            >
              Delete account
            </Link>
          </span>
        </nav>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
        <div className="text-muted-foreground mt-3 text-base leading-7">{intro}</div>
        <div className="mt-8 grid gap-8">{children}</div>
      </main>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="text-foreground/90 mt-2 grid gap-3 text-base leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_ol]:grid [&_ol]:list-decimal [&_ol]:gap-1 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1">
        {children}
      </div>
    </section>
  );
}

export function Contact() {
  if (!CONTACT_EMAIL) return null;
  return (
    <Section title="Contact">
      <p>
        Questions or requests about your data:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </Section>
  );
}
