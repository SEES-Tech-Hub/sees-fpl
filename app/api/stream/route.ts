import { connection } from "next/server";
import { addClient, removeClient, type PushClient } from "@/lib/live/push";

// GET /api/stream: live score pushes (server-sent events). See lib/live/push.ts.
//
// Not under /api/live on purpose: Cloudflare's cache rule covers /api/live,
// and a stream must never be cached. no-transform stops Next's gzip from
// holding messages back; the comment line every 25 s keeps Cloudflare
// (which closes a connection after 100 s of silence) from cutting it off.

const PING_MS = 25_000;

export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const client: PushClient = {
        send(chunk) {
          if (!closed) controller.enqueue(encoder.encode(chunk));
        },
      };
      if (!addClient(client)) {
        // Full: tell the browser to try again much later, and close. It polls meanwhile.
        controller.enqueue(encoder.encode("retry: 300000\n\n"));
        controller.close();
        return;
      }
      const ping = setInterval(() => {
        try {
          client.send(": ping\n\n");
        } catch {
          cleanup();
        }
      }, PING_MS);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        removeClient(client);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      request.signal.addEventListener("abort", () => cleanup());
      // Reconnect after 5 s if the connection drops; the comment opens the stream at once.
      client.send("retry: 5000\n: connected\n\n");
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
