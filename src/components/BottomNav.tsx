import { Link, useLocation } from "@tanstack/react-router";
import { ChartLine, FileText, Home, Plus, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const left = [
  { to: "/app", icon: Home, label: "Início" },
  { to: "/app/history", icon: ChartLine, label: "Histórico" },
] as const;

const right = [
  { to: "/app/reports", icon: FileText, label: "Relatórios" },
  { to: "/app/profile", icon: UserRound, label: "Perfil" },
] as const;

type Item = (typeof left)[number] | (typeof right)[number];

export function BottomNav() {
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");

  const tab = (item: Item) => {
    const active = path === item.to;
    const Icon = item.icon;
    return (
      <Link
        key={item.to}
        to={item.to}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-col items-center justify-center gap-1 text-xs transition active:scale-95",
          active ? "font-bold text-primary" : "font-semibold text-muted-foreground",
        )}
      >
        <Icon className="h-6 w-6" strokeWidth={2} />
        <span className="leading-none">{item.label}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card safe-bottom">
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1.5 pt-1.5">
        {left.map(tab)}
        <Link
          to="/app/new"
          aria-label="Registrar glicemia"
          className={cn(
            "-mt-7 grid h-14 w-14 place-items-center justify-self-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] transition active:scale-95",
            path === "/app/new" && "ring-4 ring-secondary",
          )}
        >
          <Plus className="h-[26px] w-[26px]" strokeWidth={2.6} />
        </Link>
        {right.map(tab)}
      </div>
    </nav>
  );
}
