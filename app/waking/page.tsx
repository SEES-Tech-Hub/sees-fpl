import type { Metadata } from "next";
import { WakingScreen } from "./waking-screen";

// The service worker (public/sw.js) saves this page at install and shows it,
// at the address the reader asked for, when our server doesn't answer (a
// restart, or the free Render server waking up) in place of Cloudflare's
// error page. It must stay fully static: no cookies, headers or data fetching.
export const metadata: Metadata = {
  title: "Waking up",
  robots: { index: false },
};

export default function WakingPage() {
  return <WakingScreen />;
}
