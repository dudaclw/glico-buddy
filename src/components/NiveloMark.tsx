import { cn } from "@/lib/utils";

// Atum estilizado da marca: corpo em movimento + onda azul-clara.
export const TUNA_BODY =
  "M4 21C12 11 29 7.5 43 12.5C47 14 50.5 16 53 18L62 7.5Q57.5 15 57.5 20.5Q57.5 26 62 33L52.5 24C44 29.5 32 31 21 29C13 27.5 7.5 25 4 21Z";
export const TUNA_FIN = "M29 9.6L37.5 3.5L38 11.6Z";
export const TUNA_WAVE = "M8 29.6C18 34 30 34.6 40 30.6C46 28.1 52 27.3 57 28.5";

export function NiveloMark({
  className,
  inverse = false,
  label = "NIVELO",
}: {
  className?: string;
  /** Corpo branco, para fundos escuros. */
  inverse?: boolean;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 66 40"
      role="img"
      aria-label={label}
      className={cn("h-10 w-auto", inverse ? "text-white" : "text-mark", className)}
    >
      <path d={TUNA_BODY} fill="currentColor" />
      <path d={TUNA_FIN} fill="currentColor" />
      <circle cx="12.5" cy="19" r="1.9" className={inverse ? "fill-hero" : "fill-background"} />
      {/* O atum acompanha o tema: corpo em --mark, onda em --accent. */}
      <path
        d={TUNA_WAVE}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NiveloLogo({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <NiveloMark className="h-6" inverse={inverse} label="" />
      <span
        className={cn(
          "font-[family-name:var(--font-display)] text-base font-semibold tracking-[0.18em]",
          inverse ? "text-white" : "text-mark",
        )}
      >
        NIVELO
      </span>
    </span>
  );
}
