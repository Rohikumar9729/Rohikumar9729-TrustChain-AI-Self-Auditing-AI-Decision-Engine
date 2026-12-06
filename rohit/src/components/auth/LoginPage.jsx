import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithPassword } from "@/lib/server-fns-auth";
import { safeReturnTo } from "@/lib/authReturnTo";

export function LoginPage() {
  const returnTo = safeReturnTo();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signInWithPassword({ data: { password } });
      window.location.assign(returnTo);
    } catch (cause) {
      setError(cause.message || "Unable to sign in.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout icon={LockKeyhole} title="TrustChain AI" subtitle="Sign in to your decision workspace">
      {error && (
        <div role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="workspace-password">Workspace password</Label>
          <Input
            id="workspace-password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <Button type="submit" className="h-12 w-full font-medium" disabled={busy}>
          {busy ? "Signing in..." : "Sign in "}
        </Button>
      </form>
    </AuthLayout>
  );
}
