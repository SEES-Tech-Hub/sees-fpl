import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Home's way into SEES HOD Games Wrapped (/wrapped), above the end-of-games card.
export function WrappedCard() {
  return (
    <Link
      href="/wrapped"
      className="sees-lift group relative mx-4 flex flex-col overflow-hidden rounded-2xl bg-wrap-green p-5 pb-3.5 text-wrap-paper shadow-raised sm:flex-row sm:items-center sm:gap-4 sm:p-8 lg:mx-0"
    >
      <span className="relative z-10 flex flex-col items-start sm:flex-1 sm:gap-1">
        <span className="font-heading text-4xl leading-[1.05] font-bold">SEES HOD Games</span>
        <span className="mt-1 -rotate-2 bg-highlight px-3 pb-1 font-heading text-4xl leading-tight font-bold text-wrap-green">Wrapped</span>
        <CallToAction className="mt-5 hidden sm:inline-flex" />
      </span>
      <Image
        src="/photos/wrapped/crew.webp"
        alt=""
        width={1080}
        height={735}
        sizes="(min-width: 640px) 420px, 100vw"
        className="wrap-card -mx-5 -mt-3 w-[calc(100%+2.5rem)] max-w-none sm:-my-6 sm:-mr-8 sm:ml-0 sm:w-[56%]"
      />
      <CallToAction className="relative z-10 flex sm:hidden" />
    </Link>
  );
}

function CallToAction({ className }: { className: string }) {
  return (
    <span className={`min-h-12 items-center justify-center gap-2 rounded-xl bg-wrap-paper px-5 font-semibold text-wrap-green ${className}`}>
      Hear it from the balls <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
    </span>
  );
}
