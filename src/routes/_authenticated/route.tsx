import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { Brand } from "@/components/Brand";
import { ProfileForm } from "@/components/ProfileForm";
import { RouteError } from "@/components/RouteError";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/queries";

// Client-only gate: the session lives in the browser, so the server cannot check it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id, email: data.user.email ?? "" };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.userId)),
  component: AuthenticatedLayout,
  errorComponent: RouteError,
});

const navLink =
  "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-primary";

function AuthenticatedLayout() {
  const { userId, email } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-2.5">
        <Link to="/workstation" aria-label="SignOutDx workstation">
          <Brand />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          <Link to="/workstation" className={navLink}>
            Workstation
          </Link>
          <Link to="/admin" className={navLink}>
            Admin / Case Builder
          </Link>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {profile && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              title={email}
              className="min-w-0 truncate rounded-md px-2.5 py-1.5 text-sm hover:bg-accent"
            >
              {profile.displayName} <span className="font-mono text-xs text-primary">PGY-{profile.pgyYear}</span>
            </button>
          )}
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            <LogOut /> Sign out
          </Button>
        </div>
      </header>

      {profile ? (
        <Outlet />
      ) : (
        <main className="mx-auto w-full max-w-sm px-4 py-16">
          <h1 className="text-xl font-semibold tracking-tight">Set up your resident profile</h1>
          <p className="mb-6 mt-1.5 text-sm text-muted-foreground">
            Signed in as {email}. Add your name and training year to open the workstation.
          </p>
          <ProfileForm userId={userId} initial={null} />
        </main>
      )}

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Your profile</DialogTitle>
            <DialogDescription>{email}</DialogDescription>
          </DialogHeader>
          <ProfileForm userId={userId} initial={profile} onSaved={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
