import Link from "next/link";
import type { Metadata } from "next";
import { SeesMark } from "@/components/brand/sees-mark";

// Privacy notice for the SEES Games Hub. Google's sign-in branding check
// needs this page linked from the OAuth consent screen. Keep it accurate:
// if the app starts collecting something new, add it here.

export const metadata: Metadata = {
  title: "Privacy",
  description: "What the SEES Games Hub collects, why, who can see it, and how to have it removed.",
};

const UPDATED = "20 December 2026";
const APP_NAME = "SEES Games Hub";
/** Where privacy questions and deletion requests go. */
const CONTACT_EMAIL = "eyitayobembe@gmail.com";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 pb-16 lg:px-6">
      <header className="flex flex-col gap-3">
        <SeesMark className="size-12 text-brand" />
        <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">SEES Games 2026</p>
        <h1 className="font-heading text-display font-bold text-brand uppercase dark:text-foreground">Privacy</h1>
        <p className="text-muted-foreground">
          The SEES Games Hub is run by the Society of Electrical &amp; Electronics and Computer Engineering Students (SEES), University of Lagos,
          for SEES Games 2026, at games.seesunilag.com. This page explains what we collect when you use it, why, who it&apos;s shared
          with, how we protect it, and how to have it deleted. Questions go to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline-offset-4 hover:underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <p className="text-sm text-muted-foreground">Last updated {UPDATED}.</p>
      </header>

      <Section title="The short version">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>You can follow every score, table and result without signing in.</li>
          <li>If you sign in with Google to play SEES Fantasy, we keep your name, email address and profile picture.</li>
          <li>Your fantasy team name and display name appear in public rankings and leagues. Your email never does.</li>
          <li>We don&apos;t sell your data, show ads or track you across other sites.</li>
          <li>You can ask us to delete your account and fantasy team at any time.</li>
        </ul>
      </Section>

      <Section title="What we collect">
        <Item name="Your Google account basics">
          When you sign in with Google we receive your name, email address and profile picture. Google tells you this on its sign-in screen. We
          don&apos;t receive your Google password or anything else from your account.
        </Item>
        <Item name="Your fantasy game">
          Your team name, year group (if you give one), squad, lineups, captain choices, transfers, chips, the mini-leagues you create or join, and
          the points and rankings worked out from them.
        </Item>
        <Item name="Match alerts (only if you turn them on)">
          If you tap the bell for notifications, your browser gives us a push address for this device and the matches or teams you chose. It
          identifies the device to the browser&apos;s push service, not to us.
        </Item>
        <Item name="How the app is used">
          To see how many people use the app, we count page views. Each browser gets a random visit number, kept on your device, and we save the
          page, the time, whether it&apos;s a phone or a computer, whether you installed the app, and the site that linked you here (like
          WhatsApp). While the app is open it says it&apos;s still there once a minute, so we can show how many people are online. If you&apos;re
          signed in, the visit is linked to your account. Our analytics use no cookies, store no IP addresses and involve no outside analytics
          companies. Page views are deleted after 120 days.
        </Item>
        <Item name="Reactions during a match">
          If you tap a reaction or cheer during a live match, we add it to that match&apos;s totals. To stop one phone flooding a match, we also
          keep how many reactions it sent and which side it cheers for, under a random number kept on your device just for reactions. That
          number isn&apos;t linked to your account or your visits, and reactions never carry your name.
        </Item>
        <Item name="Officials and organisers">
          If you&apos;re an official or admin, the events you record (goals, cards, substitutions) and changes you make are saved with your account
          in an audit log, so results can be checked.
        </Item>
        <Item name="On your device">
          A sign-in cookie keeps you signed in. Your browser also stores a few conveniences, like an unsaved squad draft, the filters you picked and
          the last tab you viewed. These stay on your device and you can clear them in your browser settings.
        </Item>
      </Section>

      <Section title="Google user data">
        <p>
          {APP_NAME} offers &quot;Sign in with Google&quot; so you can play SEES Fantasy. This section covers exactly what we do with the data
          Google shares with us.
        </p>
        <Item name="What we access">
          Only the basic profile scopes: <code>openid</code>, <code>email</code> and <code>profile</code>. That gives us your Google account ID,
          your name, your email address and your profile picture. We don&apos;t ask for or get access to your Gmail, Drive, Contacts, Calendar,
          YouTube or anything else in your Google account, and we never see your Google password.
        </Item>
        <Item name="How we use it">
          <ul className="list-disc space-y-1 pl-5">
            <li>Your Google account ID and email: to create your {APP_NAME} account, sign you in, and recognise you next time.</li>
            <li>Your name and profile picture: to show who&apos;s signed in, and as your default display name in fantasy rankings, which you can change.</li>
            <li>Your email: to contact you about your account if we need to, for example to answer a deletion request. It is never shown publicly.</li>
          </ul>
          We use Google user data for nothing else: not for advertising, not for profiling, and not to train AI or machine-learning models.
        </Item>
        <Item name="How we store and protect it">
          It&apos;s stored in our Supabase database, encrypted in transit (HTTPS) and at rest. Database rules allow each account to read only its
          own private data, and only the small SEES technical team can access the database directly. We don&apos;t keep Google access tokens
          after sign-in.
        </Item>
        <Item name="Who we share it with">
          We don&apos;t sell, rent or trade Google user data, and we don&apos;t share it with anyone except the service providers listed under
          &quot;Who handles it for us&quot;, only so they can run the app for us, or where the law requires it.
        </Item>
        <Item name="Keeping and deleting it">
          We keep it while your account exists. You can ask us to delete your account at any time by emailing{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline-offset-4 hover:underline">
            {CONTACT_EMAIL}
          </a>{" "}
          from the address you signed in with; we delete your account, your Google profile details and your fantasy team within 30 days. You
          can also remove {APP_NAME}&apos;s access at any time from your Google account&apos;s{" "}
          <a
            href="https://myaccount.google.com/connections"
            className="font-semibold text-primary underline-offset-4 hover:underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            third-party connections
          </a>{" "}
          page.
        </Item>
        <Item name="Limited Use">
          {APP_NAME}&apos;s use and transfer of information received from Google APIs adheres to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className="font-semibold text-primary underline-offset-4 hover:underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </Item>
      </Section>

      <Section title="What is public">
        Scores, fixtures, results, tables, player names and the players&apos; statistics are public, as for any sports event. For fantasy players,
        your display name, team name, year group, points and rank are shown in rankings and to the members of your leagues. Your squad for a
        matchday is visible to others only after that matchday&apos;s deadline has passed.
      </Section>

      <Section title="Why we use it">
        To run the live scores and SEES Fantasy: signing you in, saving your team, working out points and rankings, sending the alerts you asked
        for, and keeping results accurate. We use nothing for advertising.
      </Section>

      <Section title="Who handles it for us">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Supabase</strong> stores the data and handles sign-in.
          </li>
          <li>
            <strong>Render</strong> hosts the website.
          </li>
          <li>
            <strong>Cloudflare</strong> runs the domain and protects the site from attacks.
          </li>
          <li>
            <strong>Google</strong> provides the sign-in.
          </li>
          <li>
            Your browser&apos;s push service (for example Google or Apple) delivers the alerts you turned on.
          </li>
        </ul>
        <p className="mt-3">
          Like any website, our hosting providers may briefly log technical details such as IP addresses to keep the service secure and running.
          They process data only on our behalf.
        </p>
      </Section>

      <Section title="How long we keep it">
        Account and fantasy data are kept while your account exists, so results and rankings can be checked, and deleted within 30 days of your
        asking. Page views are deleted after 120 days. Alerts stop as soon as you turn them off or the browser revokes them.
      </Section>

      <Section title="Security">
        All traffic to the site is encrypted with HTTPS. Data is stored encrypted, every table has access rules enforced by the database itself,
        and only a small number of SEES technical leads can administer it. No method is perfectly secure, but we take reasonable steps to protect
        your data and will tell affected users if a breach puts it at risk.
      </Section>

      <Section title="Your choices">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Use the scores and tables without signing in.</li>
          <li>Turn match alerts off from the bell on any match, or in your browser&apos;s site settings.</li>
          <li>Ask us to see, correct or delete your data, including your account and fantasy team.</li>
        </ul>
        <p className="mt-3">
          For any of these, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline-offset-4 hover:underline">
            {CONTACT_EMAIL}
          </a>
          . We reply within 7 days and complete deletion requests within 30 days.
        </p>
      </Section>

      <Section title="Changes to this policy">
        If we change what we collect or how we use it, we&apos;ll update this page and the date at the top before the change takes effect.
      </Section>

      <Section title="Contact">
        {APP_NAME}, Society of Electrical &amp; Electronics and Computer Engineering Students (SEES), Faculty of Engineering, University of Lagos,
        Akoka, Lagos, Nigeria. Email:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline-offset-4 hover:underline">
          {CONTACT_EMAIL}
        </a>
        .
      </Section>

      <p className="text-sm text-muted-foreground">
        <Link href="/" className="font-semibold text-primary underline-offset-4 hover:underline">
          Back to the scores
        </Link>
      </p>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      <div className="text-[0.9375rem] leading-relaxed text-foreground/90">{children}</div>
    </section>
  );
}

function Item({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 last:mb-0">
      <p className="font-semibold">{name}</p>
      <div className="text-foreground/90">{children}</div>
    </div>
  );
}
