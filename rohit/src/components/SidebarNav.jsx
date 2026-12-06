import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/nav";

export default function SidebarNav({ horizontal = false  }) {
  const { pathname } = useLocation();

  return (
    <nav className={cn("flex gap-0.5", horizontal ? "flex-row items-center px-2" : "flex-col px-3")}>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] whitespace-nowrap transition-colors",
              active
                ? "bg-sidebar-accent text-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
            )}
          >
            <Icon className={cn("h-4 w-4 shrink-0", active ? "opacity-100" : "opacity-60")} />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}