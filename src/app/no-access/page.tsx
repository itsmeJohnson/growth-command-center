import { SignOutButton } from "@/components/sign-out-button";

export default function NoAccessPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">No client access yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account isn’t linked to a client workspace. Please contact your account manager.
        </p>
        <div className="mt-6 flex justify-center">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}
