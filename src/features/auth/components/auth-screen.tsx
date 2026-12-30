"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { AmbientFlow } from "@/components/marketing/visuals/ambient-gradient";
import { ArrowLeft, Loader2, MailCheck } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuthErrorMessage, isEmailNotVerifiedError } from "@/features/auth/auth-errors";
import { OtpInput } from "@/features/auth/components/otp-input";
import { PasswordInput } from "@/features/auth/components/password-input";
import { authClient } from "@/lib/auth/client";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

type AuthFlags = {
  googleEnabled: boolean;
  emailPasswordEnabled: boolean;
  isProduction: boolean;
};

type Screen = "signin" | "signup" | "verify" | "forgot-request" | "forgot-reset";
type VerifyPurpose = "signup" | "signin";
type BusyAction = "submit" | "google" | "resend" | null;

type FieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  otp?: string;
  newPassword?: string;
  confirmPassword?: string;
};

const FOOTER_LINK_CLASS =
  "inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-xs font-medium text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

const FIELD_CLASS = "h-12 min-h-12 rounded-xl bg-muted px-3 text-base";
const HEADING_CLASS =
  "font-display text-[2rem] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground sm:text-[2.35rem]";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MAX_LENGTH = 128;
const PASSWORD_MIN_LENGTH = 8;
const RESEND_COOLDOWN_SECONDS = 30;

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function useResendCooldown() {
  const [endsAt, setEndsAt] = useState(0);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (endsAt === 0) return;
    const intervalId = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) window.clearInterval(intervalId);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [endsAt]);

  function start(seconds = RESEND_COOLDOWN_SECONDS) {
    setEndsAt(Date.now() + seconds * 1000);
    setRemaining(seconds);
  }

  return { remaining, start };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-destructive">
      {message}
    </p>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm leading-snug text-destructive"
    >
      {message}
    </div>
  );
}

function FormNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <output className="block rounded-xl bg-success-muted px-3.5 py-2.5 text-sm text-success">
      {message}
    </output>
  );
}

function AuthFooter() {
  return (
    <nav aria-label="Legal and navigation" className="flex flex-wrap items-center gap-1">
      <Link to="/" className={FOOTER_LINK_CLASS}>
        Home
      </Link>
      <Link to="/privacy-policy" className={FOOTER_LINK_CLASS}>
        Privacy Policy
      </Link>
      <Link to="/terms" className={FOOTER_LINK_CLASS}>
        Terms
      </Link>
      <Link to="/refund-policy" className={FOOTER_LINK_CLASS}>
        Refund Policy
      </Link>
    </nav>
  );
}

function AuthAside() {
  return (
    <aside className="relative hidden overflow-hidden p-8 lg:flex lg:items-center lg:justify-center">
      <div className="pointer-events-none absolute inset-0 -z-0 [mask-image:radial-gradient(ellipse_at_center,black_42%,transparent_92%)]">
        <AmbientFlow className="absolute inset-0 size-full" />
      </div>
      <div className="relative z-10 w-full max-w-[640px]">
        <img
          src="/assets/product/inbox.png"
          alt="Cogni shared inbox showing conversations, contact details and Spark timeline"
          decoding="async"
          className="h-auto w-full object-contain"
        />
      </div>
    </aside>
  );
}

export function AuthScreen({
  flags,
  invite,
  plan,
  interval,
}: {
  flags: AuthFlags;
  invite?: string;
  plan?: string;
  interval?: string;
}) {
  const invitePath = invite ? `/invite/${encodeURIComponent(invite)}` : null;
  const billingPath = plan
    ? `/settings?tab=billing&plan=${encodeURIComponent(plan)}${
        interval ? `&interval=${encodeURIComponent(interval)}` : ""
      }`
    : null;
  const [screen, setScreen] = useState<Screen>("signin");
  const [verifyPurpose, setVerifyPurpose] = useState<VerifyPurpose>("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);
  const cooldown = useResendCooldown();

  function destinationFor(purpose: VerifyPurpose) {
    if (invitePath) return invitePath;
    if (billingPath) return billingPath;
    return purpose === "signup" ? "/onboarding?new=1" : "/inbox";
  }

  function clearFeedback() {
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
  }

  function switchMode(next: "signin" | "signup") {
    if (screen === next || busy !== null) return;
    setScreen(next);
    setPassword("");
    setOtp("");
    clearFeedback();
  }

  function startForgot() {
    if (busy !== null) return;
    setScreen("forgot-request");
    setResetOtp("");
    setResetPassword("");
    setResetConfirm("");
    clearFeedback();
  }

  function backToSignIn() {
    if (busy !== null) return;
    setScreen("signin");
    setOtp("");
    setResetOtp("");
    setResetPassword("");
    setResetConfirm("");
    clearFeedback();
  }

  function handleChangeEmailFromVerify() {
    if (busy !== null) return;
    const nextScreen = verifyPurpose === "signup" ? "signup" : "signin";
    setScreen(nextScreen);
    setOtp("");
    setPassword("");
    clearFeedback();
  }

  function handleChangeEmailFromReset() {
    if (busy !== null) return;
    setScreen("forgot-request");
    setResetOtp("");
    setResetPassword("");
    setResetConfirm("");
    clearFeedback();
  }

  async function handleGoogleSignIn() {
    if (busy !== null) return;
    setBusy("google");
    setFormError(null);
    try {
      const callbackURL = invitePath ?? billingPath ?? "/inbox";
      const newUserCallbackURL = invitePath ?? billingPath ?? "/onboarding?new=1";
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        newUserCallbackURL,
      });
      if (result.error) {
        toast.error(result.error.message || "Could not start Google sign-in.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start Google sign-in.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    const emailValue = normalizeEmail(email);
    const errors: FieldErrors = {};
    if (!EMAIL_PATTERN.test(emailValue)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    setFieldErrors(errors);
    setFormError(null);
    setNotice(null);
    if (Object.keys(errors).length > 0) return;

    setBusy("submit");
    try {
      const result = await authClient.signIn.email({ email: emailValue, password });
      if (result.error) {
        if (isEmailNotVerifiedError(result.error)) {
          setEmail(emailValue);
          setVerifyPurpose("signin");
          setOtp("");
          setFieldErrors({});
          setFormError(null);
          setScreen("verify");
          const sendResult = await authClient.emailOtp.sendVerificationOtp({
            email: emailValue,
            type: "email-verification",
          });
          if (sendResult.error) {
            const message = getAuthErrorMessage(
              sendResult.error,
              "Could not send the verification code.",
            );
            setFormError(message);
            toast.error(message);
          } else {
            cooldown.start();
            toast.success("We sent a verification code to your email.");
          }
          return;
        }
        const message = getAuthErrorMessage(result.error, "Could not sign in.");
        setFormError(message);
        toast.error(message);
        return;
      }
      window.location.assign(destinationFor("signin"));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not sign in. Check your connection and try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    const nameValue = name.trim();
    const emailValue = normalizeEmail(email);
    const errors: FieldErrors = {};
    if (!nameValue) errors.name = "Enter your name.";
    else if (nameValue.length > 80) errors.name = "Name must be 80 characters or fewer.";
    if (!EMAIL_PATTERN.test(emailValue)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter a password.";
    else if (password.length < PASSWORD_MIN_LENGTH) {
      errors.password = "Use at least 8 characters.";
    } else if (password.length > PASSWORD_MAX_LENGTH) {
      errors.password = "Password must be 128 characters or fewer.";
    }
    setFieldErrors(errors);
    setFormError(null);
    setNotice(null);
    if (Object.keys(errors).length > 0) return;

    setBusy("submit");
    try {
      const result = await authClient.signUp.email({
        name: nameValue,
        email: emailValue,
        password,
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not create your account.");
        setFormError(message);
        toast.error(message);
        return;
      }
      setName(nameValue);
      setEmail(emailValue);
      setVerifyPurpose("signup");
      setOtp("");
      setFieldErrors({});
      setFormError(null);
      setScreen("verify");
      cooldown.start();
      toast.success("Check your email for the 6-digit verification code.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not create your account. Check your connection and try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    if (otp.length !== 6) {
      setFieldErrors({ otp: "Enter the 6-digit code." });
      return;
    }
    setFieldErrors({});
    setFormError(null);
    setBusy("submit");
    try {
      const result = await authClient.emailOtp.verifyEmail({
        email: normalizeEmail(email),
        otp,
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not verify that code.");
        setFieldErrors({ otp: message });
        toast.error(message);
        return;
      }
      window.location.assign(destinationFor(verifyPurpose));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not verify that code. Check your connection and try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleResendVerification() {
    if (busy !== null || cooldown.remaining > 0) return;
    setBusy("resend");
    setFormError(null);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: normalizeEmail(email),
        type: "email-verification",
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not resend the code.");
        setFormError(message);
        toast.error(message);
        return;
      }
      setOtp("");
      setFieldErrors({});
      cooldown.start();
      toast.success("New code sent.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not resend the code. Try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleForgotRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    const emailValue = normalizeEmail(email);
    if (!EMAIL_PATTERN.test(emailValue)) {
      setFieldErrors({ email: "Enter a valid email address." });
      return;
    }
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
    setBusy("submit");
    try {
      const result = await authClient.emailOtp.requestPasswordReset({ email: emailValue });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not send a reset code.");
        setFormError(message);
        toast.error(message);
        return;
      }
      setEmail(emailValue);
      setResetOtp("");
      setResetPassword("");
      setResetConfirm("");
      setFieldErrors({});
      setFormError(null);
      setScreen("forgot-reset");
      cooldown.start();
      toast.success("If that email has an account, a reset code is on its way.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not send a reset code. Try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleResendReset() {
    if (busy !== null || cooldown.remaining > 0) return;
    setBusy("resend");
    setFormError(null);
    try {
      const result = await authClient.emailOtp.requestPasswordReset({
        email: normalizeEmail(email),
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not resend the reset code.");
        setFormError(message);
        toast.error(message);
        return;
      }
      setResetOtp("");
      setFieldErrors({});
      cooldown.start();
      toast.success("New reset code sent.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not resend the reset code. Try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy !== null) return;
    const emailValue = normalizeEmail(email);
    const errors: FieldErrors = {};
    if (resetOtp.length !== 6) errors.otp = "Enter the 6-digit code.";
    if (!resetPassword) errors.newPassword = "Enter a new password.";
    else if (resetPassword.length < PASSWORD_MIN_LENGTH) {
      errors.newPassword = "Use at least 8 characters.";
    } else if (resetPassword.length > PASSWORD_MAX_LENGTH) {
      errors.newPassword = "Password must be 128 characters or fewer.";
    }
    if (!resetConfirm) errors.confirmPassword = "Confirm your new password.";
    else if (resetConfirm !== resetPassword) {
      errors.confirmPassword = "Passwords don't match.";
    }
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setBusy("submit");
    try {
      const result = await authClient.emailOtp.resetPassword({
        email: emailValue,
        otp: resetOtp,
        password: resetPassword,
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not update your password.");
        if (
          result.error.code === "INVALID_OTP" ||
          result.error.code === "OTP_EXPIRED" ||
          result.error.code === "TOO_MANY_ATTEMPTS"
        ) {
          setFieldErrors({ otp: message });
        } else if (result.error.code === "PASSWORD_TOO_SHORT") {
          setFieldErrors({ newPassword: message });
        } else {
          setFormError(message);
        }
        toast.error(message);
        return;
      }
      setPassword("");
      setOtp("");
      setResetOtp("");
      setResetPassword("");
      setResetConfirm("");
      setFieldErrors({});
      setFormError(null);
      setScreen("signin");
      setNotice("Password updated. Sign in with your new password.");
      toast.success("Password updated. You can sign in now.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not update your password. Try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  const isAnyBusy = busy !== null;

  function renderModeSwitch() {
    return (
      <fieldset className="m-0 mt-6 min-w-0 border-0 p-0">
        <legend className="sr-only">Account mode</legend>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
          {(
            [
              { id: "signin", label: "Sign in" },
              { id: "signup", label: "Create account" },
            ] as const
          ).map((option) => {
            const active = screen === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                disabled={isAnyBusy}
                onClick={() => switchMode(option.id)}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full px-4 text-sm font-medium transition-[background-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
                  active
                    ? "bg-background text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  function renderGoogleSection() {
    if (!flags.googleEnabled) return null;
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={isAnyBusy}
          aria-busy={busy === "google"}
          onClick={() => void handleGoogleSignIn()}
          className="mt-6 min-h-12 w-full cursor-pointer gap-2.5 rounded-xl bg-muted text-sm font-semibold text-foreground hover:bg-accent"
        >
          {busy === "google" ? (
            <>
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Connecting…
            </>
          ) : (
            <>
              <img
                src="/assets/icons/google.svg"
                alt=""
                aria-hidden="true"
                width={18}
                height={18}
                className="size-[18px] shrink-0"
              />
              Continue with Google
            </>
          )}
        </Button>
        {flags.emailPasswordEnabled ? (
          <div className="my-5 flex items-center gap-3 text-xs font-medium text-muted-foreground">
            <span className="h-px flex-1 bg-muted" />
            or
            <span className="h-px flex-1 bg-muted" />
          </div>
        ) : null}
      </>
    );
  }

  function renderSignInForm() {
    return (
      <div className={flags.googleEnabled ? "" : "mt-6"}>
        <form onSubmit={handleSignIn} noValidate className="space-y-4">
          <FormNotice message={notice} />
          <FormError message={formError} />
          <div>
            <Label htmlFor="signin-email" className="text-sm font-medium">
              Email
            </Label>
            <Input
              id="signin-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "signin-email-error" : undefined}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              className={cn(FIELD_CLASS, "mt-1.5")}
            />
            <FieldError id="signin-email-error" message={fieldErrors.email} />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="signin-password" className="text-sm font-medium">
                Password
              </Label>
              <button
                type="button"
                disabled={isAnyBusy}
                onClick={startForgot}
                className="-my-2 inline-flex min-h-11 cursor-pointer items-center rounded-lg px-1.5 text-xs font-medium text-primary transition-[color,background-color] duration-150 ease-out hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
              >
                Forgot password?
              </button>
            </div>
            <PasswordInput
              id="signin-password"
              name="password"
              autoComplete="current-password"
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              aria-describedby={fieldErrors.password ? "signin-password-error" : undefined}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              wrapperClassName="mt-1.5"
              inputClassName={FIELD_CLASS}
            />
            <FieldError id="signin-password-error" message={fieldErrors.password} />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={isAnyBusy}
            aria-busy={busy === "submit"}
            className="min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold"
          >
            {busy === "submit" ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      </div>
    );
  }

  function renderSignUpForm() {
    return (
      <div className={flags.googleEnabled ? "" : "mt-6"}>
        <form onSubmit={handleSignUp} noValidate className="space-y-4">
          <FormError message={formError} />
          <div>
            <Label htmlFor="signup-name" className="text-sm font-medium">
              Name
            </Label>
            <Input
              id="signup-name"
              name="name"
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={80}
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.name) || undefined}
              aria-describedby={fieldErrors.name ? "signup-name-error" : undefined}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
              className={cn(FIELD_CLASS, "mt-1.5")}
            />
            <FieldError id="signup-name-error" message={fieldErrors.name} />
          </div>
          <div>
            <Label htmlFor="signup-email" className="text-sm font-medium">
              Email
            </Label>
            <Input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              className={cn(FIELD_CLASS, "mt-1.5")}
            />
            <FieldError id="signup-email-error" message={fieldErrors.email} />
          </div>
          <div>
            <Label htmlFor="signup-password" className="text-sm font-medium">
              Password
            </Label>
            <PasswordInput
              id="signup-password"
              name="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              aria-describedby={fieldErrors.password ? "signup-password-error" : undefined}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              wrapperClassName="mt-1.5"
              inputClassName={FIELD_CLASS}
            />
            <FieldError id="signup-password-error" message={fieldErrors.password} />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={isAnyBusy}
            aria-busy={busy === "submit"}
            className="min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold"
          >
            {busy === "submit" ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Creating account…
              </>
            ) : (
              "Create account"
            )}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            By creating an account you agree to our{" "}
            <Link
              to="/terms"
              className="font-medium text-foreground underline underline-offset-2 transition-[color] duration-150 ease-out hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              to="/privacy-policy"
              className="font-medium text-foreground underline underline-offset-2 transition-[color] duration-150 ease-out hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </form>
      </div>
    );
  }

  function renderVerifyScreen() {
    return (
      <div>
        <MailCheck className="size-8 text-primary" aria-hidden="true" />
        <h1 className={cn(HEADING_CLASS, "mt-4")}>Check your email</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Enter the 6-digit code we sent to{" "}
          <span className="font-medium break-all text-foreground">{normalizeEmail(email)}</span>.
        </p>
        <form onSubmit={handleVerifyOtp} noValidate className="mt-7 space-y-4">
          <FormError message={formError} />
          <div>
            <OtpInput
              value={otp}
              onChange={(value) => {
                setOtp(value);
                if (fieldErrors.otp) setFieldErrors({});
              }}
              disabled={isAnyBusy}
              invalid={Boolean(fieldErrors.otp)}
              describedBy={fieldErrors.otp ? "verify-otp-error" : undefined}
              label="Verification code"
            />
            <FieldError id="verify-otp-error" message={fieldErrors.otp} />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={isAnyBusy}
            aria-busy={busy === "submit"}
            className="min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold"
          >
            {busy === "submit" ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Verifying…
              </>
            ) : (
              "Verify email"
            )}
          </Button>
        </form>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
          <button
            type="button"
            disabled={isAnyBusy}
            onClick={handleChangeEmailFromVerify}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Change email
          </button>
          <button
            type="button"
            disabled={isAnyBusy || cooldown.remaining > 0}
            onClick={() => void handleResendVerification()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-primary transition-[color,background-color] duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:opacity-70"
          >
            {busy === "resend" ? (
              <>
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Sending…
              </>
            ) : cooldown.remaining > 0 ? (
              `Resend in ${cooldown.remaining}s`
            ) : (
              "Resend code"
            )}
          </button>
        </div>
      </div>
    );
  }

  function renderForgotRequestScreen() {
    return (
      <div>
        <button
          type="button"
          disabled={isAnyBusy}
          onClick={backToSignIn}
          className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to sign in
        </button>
        <h1 className={cn(HEADING_CLASS, "mt-3")}>Reset your password</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Enter your account email and we&apos;ll send a 6-digit reset code.
        </p>
        <form onSubmit={handleForgotRequest} noValidate className="mt-7 space-y-4">
          <FormError message={formError} />
          <div>
            <Label htmlFor="forgot-email" className="text-sm font-medium">
              Email
            </Label>
            <Input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={fieldErrors.email ? "forgot-email-error" : undefined}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) setFieldErrors({});
              }}
              className={cn(FIELD_CLASS, "mt-1.5")}
            />
            <FieldError id="forgot-email-error" message={fieldErrors.email} />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={isAnyBusy}
            aria-busy={busy === "submit"}
            className="min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold"
          >
            {busy === "submit" ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Sending code…
              </>
            ) : (
              "Send reset code"
            )}
          </Button>
        </form>
      </div>
    );
  }

  function renderForgotResetScreen() {
    return (
      <div>
        <button
          type="button"
          disabled={isAnyBusy}
          onClick={handleChangeEmailFromReset}
          className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-[background-color,color] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Use a different email
        </button>
        <h1 className={cn(HEADING_CLASS, "mt-3")}>Choose a new password</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Enter the code sent to{" "}
          <span className="font-medium break-all text-foreground">{normalizeEmail(email)}</span> and
          set a new password.
        </p>
        <form onSubmit={handleResetPassword} noValidate className="mt-7 space-y-4">
          <FormError message={formError} />
          <div>
            <OtpInput
              value={resetOtp}
              onChange={(value) => {
                setResetOtp(value);
                if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: undefined }));
              }}
              disabled={isAnyBusy}
              invalid={Boolean(fieldErrors.otp)}
              describedBy={fieldErrors.otp ? "reset-otp-error" : undefined}
              label="Reset code"
            />
            <FieldError id="reset-otp-error" message={fieldErrors.otp} />
          </div>
          <div>
            <Label htmlFor="reset-password" className="text-sm font-medium">
              New password
            </Label>
            <PasswordInput
              id="reset-password"
              name="new-password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.newPassword) || undefined}
              aria-describedby={fieldErrors.newPassword ? "reset-password-error" : undefined}
              value={resetPassword}
              onChange={(event) => {
                setResetPassword(event.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
              }}
              wrapperClassName="mt-1.5"
              inputClassName={FIELD_CLASS}
            />
            <FieldError id="reset-password-error" message={fieldErrors.newPassword} />
          </div>
          <div>
            <Label htmlFor="reset-password-confirm" className="text-sm font-medium">
              Confirm new password
            </Label>
            <PasswordInput
              id="reset-password-confirm"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              disabled={isAnyBusy}
              aria-invalid={Boolean(fieldErrors.confirmPassword) || undefined}
              aria-describedby={
                fieldErrors.confirmPassword ? "reset-password-confirm-error" : undefined
              }
              value={resetConfirm}
              onChange={(event) => {
                setResetConfirm(event.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              wrapperClassName="mt-1.5"
              inputClassName={FIELD_CLASS}
            />
            <FieldError id="reset-password-confirm-error" message={fieldErrors.confirmPassword} />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={isAnyBusy}
            aria-busy={busy === "submit"}
            className="min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold"
          >
            {busy === "submit" ? (
              <>
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Updating password…
              </>
            ) : (
              "Update password"
            )}
          </Button>
        </form>
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            disabled={isAnyBusy || cooldown.remaining > 0}
            onClick={() => void handleResendReset()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-primary transition-[color,background-color] duration-150 ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:opacity-70"
          >
            {busy === "resend" ? (
              <>
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                Sending…
              </>
            ) : cooldown.remaining > 0 ? (
              `Resend in ${cooldown.remaining}s`
            ) : (
              "Resend code"
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-h-dvh min-w-0 flex-col px-5 py-5 sm:px-10 sm:py-7 lg:px-14">
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col">
          <header className="flex items-center justify-between">
            <Link
              to="/"
              aria-label={`${BRAND.name} home`}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg pr-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <CogniMascot size={44} mood="idle" />
              <span className="text-xl font-semibold tracking-tight">{BRAND.name}</span>
            </Link>
          </header>

          <main className="flex min-w-0 flex-1 flex-col justify-center py-10">
            {screen === "signin" && (
              <div>
                <h1 className={HEADING_CLASS}>Welcome back</h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Sign in to your Cogni workspace.
                </p>
                {renderModeSwitch()}
                {renderGoogleSection()}
                {flags.emailPasswordEnabled ? renderSignInForm() : null}
              </div>
            )}

            {screen === "signup" && (
              <div>
                <h1 className={HEADING_CLASS}>Create your account</h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Verify your email to start using Cogni.
                </p>
                {renderModeSwitch()}
                {renderGoogleSection()}
                {flags.emailPasswordEnabled ? renderSignUpForm() : null}
              </div>
            )}

            {screen === "verify" && renderVerifyScreen()}
            {screen === "forgot-request" && renderForgotRequestScreen()}
            {screen === "forgot-reset" && renderForgotResetScreen()}
          </main>

          <AuthFooter />
        </div>
      </div>

      <AuthAside />
    </div>
  );
}
