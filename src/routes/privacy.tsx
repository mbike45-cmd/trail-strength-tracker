import { createFileRoute, Link } from "@tanstack/react-router";

import { Contact, LegalPage, Section } from "@/components/legal-page";
import { POLICY_UPDATED } from "@/lib/site";

const TITLE = "Cairn privacy policy";
const DESCRIPTION =
  "What the Cairn workout and meal tracker keeps on your phone, what leaves it, and how to delete your account.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          Cairn is an Android app for logging workouts and meals. Almost everything you enter stays
          on your phone. This page says what does leave it, who receives it and how to remove it.
          Last updated {POLICY_UPDATED}.
        </p>
      }
    >
      <Section title="What stays on your phone">
        <ul>
          <li>
            Your workouts: hikes, weight sessions, treadmill and stair climber entries, with their
            notes.
          </li>
          <li>
            Your meals, the foods you saved under My foods, your weekly goal and your settings.
          </li>
          <li>
            The training weeks, meal ideas and recipes Cairn suggested, and the choices you made in
            them.
          </li>
        </ul>
        <p>
          None of this is uploaded to Cairn's servers. Removing the app, or clearing its storage in
          Android's settings, deletes it.
        </p>
      </Section>

      <Section title="Samsung Health and Health Connect">
        <p>
          If you choose to import workouts, Cairn asks Android's Health Connect for permission to
          read your exercise sessions, distance, elevation gained, floors climbed and calories
          burned. It reads the last 30 days, only when you tap Import, and only to add those
          workouts to your log on your phone.
        </p>
        <p>
          If you turn on Steps, Cairn also asks for permission to read your step count. It reads the
          daily totals for the last seven days while the app is open, to show today's steps and
          your progress toward your step goal. Up to 30 days of daily totals are kept on your phone.
          Step totals are not included in what is sent for a training week.
        </p>
        <p>
          With your permission, Cairn reads your step count from Health Connect (including data
          synced from Samsung Health) to show a daily step counter in the app. Step data is used
          only for your own activity summary and is never sold or shared.
        </p>
        <p>
          Health Connect data is never uploaded, never shared with anyone, and never used for
          advertising. Cairn does not write to Health Connect. You can withdraw the permission at
          any time in Health Connect's settings.
        </p>
        <p>
          Imported workouts become part of your log. If you later ask for a training week, a short
          summary of your recent log is sent as described under "The AI features" below.
        </p>
      </Section>

      <Section title="The camera">
        <p>
          The camera is used only to read the barcode on food packaging. No photo or video is saved
          or sent; only the barcode number is used.
        </p>
      </Section>

      <Section title="Looking up food">
        <p>
          Food lookups go from your phone straight to{" "}
          <a href="https://world.openfoodfacts.org">Open Food Facts</a>, a public food database. It
          receives the barcode number when you scan or type a barcode, and the food name you typed
          when you tap Look up nutrition. As with any internet request, it also sees your phone's IP
          address.
        </p>
        <p>
          A food from My foods is published to Open Food Facts only when you tap to share that food
          and confirm. It is sent under your own Open Food Facts account, whose username and
          password are kept on your phone, and it becomes public there under Open Food Facts' own
          terms.
        </p>
      </Section>

      <Section title="Your account">
        <p>
          An account is optional and only needed for the AI features. If you create one, Cairn keeps
          your email address and an encrypted form of your password, so you can sign in and reset
          your password by email. These are stored with Lovable, the company that hosts Cairn's
          servers.
        </p>
      </Section>

      <Section title="Cairn Pro purchases">
        <p>
          Cairn Pro is bought through Google Play, which handles the payment. Cairn never sees your
          card details. It only asks Google Play whether your Google account has Cairn Pro, and
          keeps that answer on your phone.
        </p>
      </Section>

      <Section title="The AI features">
        <p>
          These run only when you tap the button for them while signed in. Each request goes through
          Cairn's servers to an AI model provided by OpenAI through Lovable.
        </p>
        <ul>
          <li>
            <strong>Training week:</strong> your goal, how many days you want to train, your units
            and a summary of up to four weeks of your own workouts, without your notes.
          </li>
          <li>
            <strong>Meal ideas:</strong> the foods you ticked, what you are looking for (such as
            high protein, low carb or mainly vegetarian), your daily calorie target and
            anything you asked to leave out. The meals you logged and My foods are not sent.
          </li>
          <li>
            <strong>Recipes:</strong> the name, portion, calories and protein of the one suggested
            meal you opened, and your leave-out line.
          </li>
          <li>
            <strong>Ask for a recipe:</strong> what you asked for, the dietary needs you ticked,
            your notes and the number of servings, along with the recipe as it is built (its name,
            ingredients and steps) and any change you ask for. The meals you logged and My foods
            are not sent.
          </li>
        </ul>
        <p>
          Cairn's servers pass these on and return the answer; they do not store them. The results
          are kept on your phone.
        </p>
      </Section>

      <Section title="What Cairn does not do">
        <ul>
          <li>It shows no advertising and contains no advertising or tracking tools.</li>
          <li>It does not sell or rent your data.</li>
          <li>It does not track your location. A hike's location is whatever you type.</li>
        </ul>
      </Section>

      <Section title="Deleting your data">
        <p>
          You can delete your account in the app under Account, or on the{" "}
          <Link to="/delete-account">account deletion page</Link>. Your email address and password
          are removed straight away. Data on your phone is removed by deleting the app.
        </p>
      </Section>

      <Section title="This website">
        <p>
          These pages, and the page where you set a new password, are hosted by Lovable. We use
          Lovable's visitor analytics here. It uses no cookies, stores nothing on your device,
          doesn't keep IP addresses and doesn't identify visitors. Lovable collects this data for
          us. <a href="https://lovable.dev/privacy">Lovable's privacy policy</a> explains how it
          handles it.
        </p>
        <p>
          It records the pages visited, where visitors came from, their country, browser, operating
          system and device type, how long they stay, how fast pages load, errors, and which buttons
          and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.
        </p>
        <p>
          We record clicks for every visitor, unless your browser sends a Global Privacy Control
          signal. We count basic visit statistics for every visitor: pages visited, time on page,
          page speed and errors. This uses no cookies and doesn't identify you.
        </p>
        <p>
          Our hosting provider sets one strictly necessary cookie. It makes sure every page you load
          comes from the same version of the site. It holds no information about you and expires
          within 7 days.
        </p>
        <p>
          When you set a new password or delete your account on this site, your browser briefly
          stores a sign-in session so the request can be made as you. It is removed when the step
          finishes.
        </p>
      </Section>

      <Section title="Children">
        <p>Cairn is not directed at children under 13, and accounts are not meant for them.</p>
      </Section>

      <Section title="Changes">
        <p>If this policy changes, the new version is published here with a new date.</p>
      </Section>

      <Contact />
    </LegalPage>
  );
}
