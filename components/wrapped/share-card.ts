import { toast } from "sonner";

const TEXT = "SEES HOD Games Wrapped, as told by the balls:";

/** The card as a JPEG: some apps' share sheets refuse WebP. */
function toJpeg(img: HTMLImageElement, name: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")?.drawImage(img, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(new File([b], name, { type: "image/jpeg" })) : reject(new Error("No picture"))), "image/jpeg", 0.92),
  );
}

const ready = new Map<number, File>();
const making = new Map<number, Promise<File>>();

/**
 * Make a card's picture ahead of the tap. Encoding takes a second or more on
 * a phone, and phones only open the share sheet straight after a tap.
 */
export function prepareCard(img: HTMLImageElement | null, number: number): Promise<File> {
  const started = making.get(number);
  if (started) return started;
  const work = (async () => {
    if (!img) throw new Error("No picture");
    if (!img.complete || !img.naturalWidth) await img.decode();
    const file = await toJpeg(img, `sees-hod-games-wrapped-${number}.jpg`);
    ready.set(number, file);
    return file;
  })();
  making.set(number, work);
  // A failed one (no connection) can be tried again.
  work.catch(() => making.delete(number));
  return work;
}

/**
 * Share a card's picture with the link to Wrapped, through the phone's share
 * sheet. Where that can't take pictures (most laptops), download it instead.
 */
export async function shareCard(img: HTMLImageElement | null, number: number) {
  try {
    // Nothing is awaited before share() once the picture is ready.
    const file = ready.get(number) ?? (await prepareCard(img, number));
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${TEXT} ${window.location.origin}/wrapped` });
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Picture downloaded");
  } catch (e) {
    if ((e as Error).name !== "AbortError") toast.error("Couldn't share the picture. Try again.");
  }
}
