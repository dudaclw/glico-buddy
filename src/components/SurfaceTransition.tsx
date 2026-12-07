import { useEffect, useState } from "react";
import { consumeSurfaceTransition } from "@/services/surface";

// "Subir à superfície": ao sair do onboarding, o oceano sobe e revela a home.
// Com "reduzir movimento" ligado, o CSS troca a subida por um sumiço sem deslocamento.
export function SurfaceTransition() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!consumeSurfaceTransition()) return;
    setActive(true);
    // Rede de segurança caso o animationend não dispare (aba em segundo plano).
    const id = window.setTimeout(() => setActive(false), 1400);
    return () => window.clearTimeout(id);
  }, []);

  if (!active) return null;

  return (
    <div
      aria-hidden
      onAnimationEnd={() => setActive(false)}
      className="bg-ocean animate-surface pointer-events-none fixed inset-0 z-[60]"
    >
      {[18, 42, 66, 84].map((left, i) => (
        <span
          key={left}
          className="absolute bottom-[12%] rounded-full border border-white/40 bg-white/10"
          style={{ left: `${left}%`, width: 10 + i * 4, height: 10 + i * 4 }}
        />
      ))}
    </div>
  );
}
