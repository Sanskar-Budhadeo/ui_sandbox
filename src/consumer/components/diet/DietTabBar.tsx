import { NavLink, useLocation } from "react-router-dom";
import { ScanLine, PieChart, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/diet/scan", label: "Scan", icon: ScanLine },
  { to: "/diet", label: "Daily Intake", icon: PieChart, exact: true },
  { to: "/diet/coach", label: "Coach", icon: MessageCircle },
];

export const DietTabBar = () => {
  const { pathname } = useLocation();
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 backdrop-blur md:relative md:border-t-0 md:bg-transparent">
      <div className="mx-auto max-w-md grid grid-cols-3">
        {tabs.map(({ to, label, icon: Icon, exact }) => {
          const active = exact ? pathname === to : pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className={cn(
                "flex flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors",
                active ? "text-category-hair" : "text-muted-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", active && "fill-category-hair-light/40")} />
              {label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
