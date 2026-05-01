import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, FolderKanban, ListChecks, LogOut, Shield, User as UserIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
];

export default function AppLayout() {
  const { user, role, signOut, isAdmin } = useAuth();
  const loc = useLocation();
  const title = nav.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label ?? "TaskTeam";

  return (
    <div className="min-h-screen flex w-full bg-background">
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="px-6 py-5 flex items-center gap-2">
          <div
            className="h-8 w-8 rounded-lg grid place-items-center font-bold text-primary-foreground text-sm"
            style={{ background: "var(--gradient-brand)" }}
          >
            TT
          </div>
          <span className="font-semibold text-sidebar-foreground/95">TaskTeam</span>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-2 py-2 text-sm">
            <div className="h-8 w-8 rounded-full bg-sidebar-accent grid place-items-center">
              <UserIcon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate text-sidebar-foreground">{user?.email}</div>
              <div className="flex items-center gap-1 text-xs text-sidebar-foreground/60">
                {isAdmin && <Shield className="h-3 w-3" />}
                {role ?? "—"}
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-border bg-card/60 backdrop-blur flex items-center justify-between px-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          <div className="md:hidden text-xs text-muted-foreground">{role}</div>
        </header>
        <div className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </div>
        {/* Mobile bottom nav */}
        <nav className="md:hidden border-t border-border bg-card grid grid-cols-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn("flex flex-col items-center gap-1 py-2 text-xs",
                  isActive ? "text-primary" : "text-muted-foreground")
              }
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </main>
    </div>
  );
}