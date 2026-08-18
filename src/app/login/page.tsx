import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth, signIn } from "@/auth";
import { AuthError } from "next-auth";
import { defaultLandingPath, type SessionUser } from "@/lib/authz";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/misc";

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const password = String(formData.get("password") ?? "");

  // Rate-limit sign-in attempts per email + per client IP (spec §34) — 8 attempts / 10 min.
  const hdrs = await headers();
  const ip = (hdrs.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const emailLimit = rateLimit(`login:email:${email}`, 8, 10 * 60_000);
  const ipLimit = rateLimit(`login:ip:${ip}`, 20, 10 * 60_000);
  if (!emailLimit.ok || !ipLimit.ok) {
    redirect("/login?error=rate");
  }

  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (err) {
    if (err instanceof AuthError) {
      redirect("/login?error=1");
    }
    throw err;
  }
  resetRateLimit(`login:email:${email}`);
  redirect("/");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect(await defaultLandingPath(session.user as SessionUser));
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/40 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            G
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Client Growth Portal</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to your growth dashboard</p>
        </div>

        <form action={login} className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
          {error === "rate" ? (
            <p className="rounded-md bg-warning/10 px-3 py-2 text-sm text-warning">
              Too many sign-in attempts. Please wait a few minutes and try again.
            </p>
          ) : error ? (
            <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
              Invalid email or password. Please try again.
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@company.com" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <Button type="submit" size="lg" className="w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Secured with role-based access and per-client data isolation.
        </p>
      </div>
    </div>
  );
}
