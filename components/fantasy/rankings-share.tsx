"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Download, Link2, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

// Share the top of the rankings as a picture: the podium with the crown, the
// next places below it and, when you're signed in, your own rank at the
// bottom. Made fresh by /fantasy/rankings-image/<format> for the table you're
// looking at (overall, a year, or the latest matchday). Same sheet as
// "Share XI": Download image, Share… (where the phone can share files), and
// Copy link to this table.

type Format = "post" | "story";

const noop = () => () => {};
const canShareFiles = () => {
  try {
    return typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([""], "r.png", { type: "image/png" })] });
  } catch {
    return false;
  }
};

export function RankingsShare({ query, title }: { query: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>("post");
  const [stamp, setStamp] = useState(0);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [copied, setCopied] = useState(false);
  const shareFiles = useSyncExternalStore(noop, canShareFiles, () => false);

  const src = `/fantasy/rankings-image/${format}?${query ? `${query}&` : ""}t=${stamp}`;
  const link = () => `${window.location.origin}/fantasy/rankings${query ? `?${query}` : ""}`;

  async function file() {
    const res = await fetch(src);
    if (!res.ok) throw new Error(String(res.status));
    return new File([await res.blob()], `sees-fantasy-rankings-${format}.png`, { type: "image/png" });
  }

  async function download() {
    setBusy("download");
    try {
      const f = await file();
      const url = URL.createObjectURL(f);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Couldn't make the picture. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    try {
      await navigator.share({ files: [await file()], text: `${title} on SEES Fantasy: ${link()}` });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("Couldn't share the picture. Try Download instead.");
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Long-press the address bar instead.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStamp(Date.now());
          setOpen(true);
        }}
        className="flex h-11 shrink-0 items-center gap-2 self-end rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition-transform outline-none hover:bg-secondary/80 focus-visible:ring-3 focus-visible:ring-ring active:scale-95"
      >
        <Share2 className="size-4" aria-hidden />
        Share table
      </button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="mx-auto max-w-md">
          <DrawerHeader className="text-left">
            <DrawerTitle className="font-heading text-xl font-bold uppercase">Share the table</DrawerTitle>
            <DrawerDescription>{title} as a picture for your status or story.</DrawerDescription>
          </DrawerHeader>

          <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
            <div role="radiogroup" aria-label="Picture shape" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
              {(["post", "story"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={format === f}
                  onClick={() => setFormat(f)}
                  className={cn(
                    "h-10 rounded-lg text-sm font-semibold transition-colors",
                    format === f ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f === "post" ? "Post" : "Story"}
                </button>
              ))}
            </div>

            <div
              className="relative mx-auto flex w-full items-center justify-center rounded-xl bg-muted"
              style={{ aspectRatio: format === "post" ? "4 / 5" : "9 / 16", maxHeight: "42vh" }}
            >
              {open && (
                // eslint-disable-next-line @next/next/no-img-element -- a generated PNG, shown as is
                <img
                  key={src}
                  src={src}
                  alt={`${title} as a ${format}`}
                  onLoad={() => setLoaded(src)}
                  className={cn("h-full max-h-[42vh] w-auto rounded-xl object-contain transition-opacity", loaded === src ? "opacity-100" : "opacity-0")}
                />
              )}
              {loaded !== src && <Loader2 className="absolute size-6 animate-spin text-muted-foreground" aria-label="Making the picture" />}
            </div>

            <button
              type="button"
              onClick={download}
              disabled={busy !== null}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-[0.9375rem] font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {busy === "download" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
              Download image
            </button>
            {shareFiles && (
              <button
                type="button"
                onClick={share}
                disabled={busy !== null}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-secondary text-[0.9375rem] font-semibold text-secondary-foreground transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {busy === "share" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
                Share…
              </button>
            )}
            <button
              type="button"
              onClick={copy}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold transition-colors hover:bg-muted"
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
              Copy link to this table
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
