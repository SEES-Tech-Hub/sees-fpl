import { Suspense } from "react";
import { ChampionsIntroGate } from "@/components/champions/champions-intro-gate";
import { SiteHeader } from "@/components/shell/AppShell";

// Owner: Fortune. The public pages (home, sports, tables, matches)
// share the site header. Fantasy, the console, admin and sign-in have their
// own layouts, and the offline page stays outside so the service worker
// caches it without anyone's account in the header. The route group
// doesn't change any URL.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
      {/* The football champions' intro: greets a reader once, on whichever page they land. */}
      <Suspense fallback={null}>
        <ChampionsIntroGate />
      </Suspense>
    </>
  );
}
