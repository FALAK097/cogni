import { AuthForm } from "@/components/auth/auth-form";
import { isEmailPasswordAuthEnabled } from "@/lib/auth/server";
import { safeReturnPath } from "@/lib/auth/return-path";

export const metadata = {
  title: "Sign Up",
  description: "Create your cogni workspace.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : undefined;
  const callbackURL = safeReturnPath(
    typeof params?.callbackURL === "string" ? params.callbackURL : undefined,
  );
  const allowEmailPassword = isEmailPasswordAuthEnabled();

  return (
    <div className="flex flex-col gap-8">
      <div className="space-y-2">
        <h1 className="font-display text-5xl font-[520] tracking-[-0.045em] text-foreground">
          Create an account.
        </h1>
        <p className="text-[15px] leading-7 text-muted-foreground">
          Get started with your cogni workspace.
        </p>
      </div>

      <AuthForm mode="sign-up" callbackURL={callbackURL} allowEmailPassword={allowEmailPassword} />
    </div>
  );
}
