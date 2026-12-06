import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import SidebarNav from "@/components/SidebarNav";
import { Image } from "@/components/ui/image";
import { IMAGES } from "@/lib/imagery";

export default function AppShell({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <div className="flex w-full">
        <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
          <div className="px-5 pb-5 pt-6">
            <div className="tc-display text-[19px] leading-none">TrustChain</div>
            <div className="mt-2 text-[10.1px] uppercase tracking-[0.22em] text-muted-foreground">
              Decision intelligence
            </div>
          </div>
          <div className="mx-5 h-px tc-hairline" />
          <div className="flex-1 overflow-y-auto py-3">
            <SidebarNav />
          </div>

          <div className="px-3 pb-4">
            <div className="tc-frame mb-3 h-24 w-full">
              <Image
                src={IMAGES.archive}
                alt="Archive of case files"
                fittingType="fill"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="truncate px-1 text-[11px] text-muted-foreground">
              {user?.full_name || user?.email || "Signed in"}
            </div>
            <button
              onClick={() => logout()}
              className="mt-1 flex w-full items-center gap-2 rounded-sm px-1 py-1.5 text-[11.5px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
            <div className="flex items-baseline gap-2">
              <span className="tc-display text-[16px] leading-none">TrustChain</span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">AI</span>
            </div>
            <button onClick={() => logout()} className="text-[11px] text-muted-foreground">
              Sign out
            </button>
          </header>
          <div className="lg:hidden">
            <div className="overflow-x-auto border-b border-border py-1">
              <SidebarNav horizontal />
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}