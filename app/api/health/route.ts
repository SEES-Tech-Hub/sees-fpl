// Health check for Render and UptimeRobot. Touches nothing (no database), so
// pinging it every 5 minutes only keeps the free Render server awake.
export function GET() {
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
}
