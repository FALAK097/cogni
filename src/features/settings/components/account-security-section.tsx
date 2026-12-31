"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { getAuthErrorMessage } from "@/features/auth/auth-errors";
import { OtpInput } from "@/features/auth/components/otp-input";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { AccountSecurity } from "@/features/auth/server-fn";
import { authClient } from "@/lib/auth/client";

const INPUT_CLASS =
  "h-11 min-h-11 w-full rounded-lg bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground sm:text-sm";
const LABEL_CLASS = "mb-2 block text-xs font-medium text-muted-foreground";
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const RESEND_COOLDOWN_SECONDS = 30;

type PasswordFieldErrors = {
  current?: string;
  newPassword?: string;
  confirmPassword?: string;
  otp?: string;
};

function SettingsFieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-xs text-destructive">
      {message}
    </p>
  );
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

export function AccountSecuritySection({
  email,
  security,
  isLoading,
  isError,
  onRetry,
  onRefetch,
}: {
  email: string;
  security: AccountSecurity | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onRefetch: () => Promise<unknown> | void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<PasswordFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showSetup, setShowSetup] = useState(false);
  const [setupOtp, setSetupOtp] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupConfirm, setSetupConfirm] = useState("");
  const [setupErrors, setSetupErrors] = useState<PasswordFieldErrors>({});
  const [setupFormError, setSetupFormError] = useState<string | null>(null);
  const [setupBusy, setSetupBusy] = useState<"send" | "resend" | "submit" | null>(null);
  const cooldown = useResendCooldown();

  const hasPassword = security?.hasPassword ?? false;

  function resetSetupState() {
    setSetupOtp("");
    setSetupPassword("");
    setSetupConfirm("");
    setSetupErrors({});
    setSetupFormError(null);
  }

  async function handleStartSetPassword() {
    if (setupBusy !== null) return;
    setSetupBusy("send");
    setSetupFormError(null);
    try {
      const result = await authClient.emailOtp.requestPasswordReset({ email });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not send a verification code.");
        setSetupFormError(message);
        toast.error(message);
        return;
      }
      resetSetupState();
      setShowSetup(true);
      cooldown.start();
      toast.success("Verification code sent. Check your inbox.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not send a verification code.";
      setSetupFormError(message);
      toast.error(message);
    } finally {
      setSetupBusy(null);
    }
  }

  async function handleResendSetupCode() {
    if (setupBusy !== null || cooldown.remaining > 0) return;
    setSetupBusy("resend");
    setSetupFormError(null);
    try {
      const result = await authClient.emailOtp.requestPasswordReset({ email });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not resend the code.");
        setSetupFormError(message);
        toast.error(message);
        return;
      }
      setSetupOtp("");
      setSetupErrors({});
      cooldown.start();
      toast.success("New code sent.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not resend the code.";
      setSetupFormError(message);
      toast.error(message);
    } finally {
      setSetupBusy(null);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const nextErrors: PasswordFieldErrors = {};
    if (!currentPassword) nextErrors.current = "Enter your current password.";
    if (!newPassword) nextErrors.newPassword = "Enter a new password.";
    else if (newPassword.length < PASSWORD_MIN_LENGTH) {
      nextErrors.newPassword = "Use at least 8 characters.";
    } else if (newPassword.length > PASSWORD_MAX_LENGTH) {
      nextErrors.newPassword = "Password must be 128 characters or fewer.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword = "Choose a password different from your current one.";
    }
    if (!confirmPassword) nextErrors.confirmPassword = "Confirm your new password.";
    else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords don't match.";
    }
    setErrors(nextErrors);
    setFormError(null);
    setUpdated(false);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not update your password.");
        if (result.error.code === "INVALID_PASSWORD") {
          setErrors({ current: message });
        } else {
          setFormError(message);
        }
        toast.error(message);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setErrors({});
      setUpdated(true);
      toast.success("Password updated.");
      await onRefetch();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not update your password.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (setupBusy !== null) return;
    const nextErrors: PasswordFieldErrors = {};
    if (setupOtp.length !== 6) nextErrors.otp = "Enter the 6-digit code.";
    if (!setupPassword) nextErrors.newPassword = "Enter a new password.";
    else if (setupPassword.length < PASSWORD_MIN_LENGTH) {
      nextErrors.newPassword = "Use at least 8 characters.";
    } else if (setupPassword.length > PASSWORD_MAX_LENGTH) {
      nextErrors.newPassword = "Password must be 128 characters or fewer.";
    }
    if (!setupConfirm) nextErrors.confirmPassword = "Confirm your new password.";
    else if (setupConfirm !== setupPassword) {
      nextErrors.confirmPassword = "Passwords don't match.";
    }
    setSetupErrors(nextErrors);
    setSetupFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSetupBusy("submit");
    try {
      const result = await authClient.emailOtp.resetPassword({
        email,
        otp: setupOtp,
        password: setupPassword,
      });
      if (result.error) {
        const message = getAuthErrorMessage(result.error, "Could not set your password.");
        if (
          result.error.code === "INVALID_OTP" ||
          result.error.code === "OTP_EXPIRED" ||
          result.error.code === "TOO_MANY_ATTEMPTS"
        ) {
          setSetupErrors({ otp: message });
        } else if (result.error.code === "PASSWORD_TOO_SHORT") {
          setSetupErrors({ newPassword: message });
        } else {
          setSetupFormError(message);
        }
        toast.error(message);
        return;
      }
      resetSetupState();
      setShowSetup(false);
      toast.success("Password set. You can now sign in with email and password.");
      await onRefetch();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not set your password.";
      setSetupFormError(message);
      toast.error(message);
    } finally {
      setSetupBusy(null);
    }
  }

  if (isLoading && !security) {
    return (
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-foreground">Password</h3>
        <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2
            className="size-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Loading sign-in methods…
        </p>
      </div>
    );
  }

  if (isError && !security) {
    return (
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-foreground">Password</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Could not load sign-in methods.</span>
          <Button
            type="button"
            variant="secondary"
            onClick={onRetry}
            className="min-h-9 cursor-pointer bg-muted px-3 text-xs text-foreground hover:bg-accent"
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!security) return null;

  if (!hasPassword) {
    return (
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-foreground">Password</h3>
        {!showSetup ? (
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              No password set. Add one to sign in with email and password.
            </p>
            <Button
              type="button"
              variant="secondary"
              disabled={setupBusy !== null}
              onClick={() => void handleStartSetPassword()}
              className="min-h-11 shrink-0 cursor-pointer gap-2 self-start bg-muted px-4 text-sm text-foreground hover:bg-accent sm:min-h-10"
            >
              {setupBusy === "send" ? (
                <Loader2
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {setupBusy === "send" ? "Sending code…" : "Set password"}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSetPassword} noValidate className="mt-2 space-y-4">
            {setupFormError ? (
              <div
                role="alert"
                className="rounded-xl bg-destructive-muted px-3 py-3 text-xs leading-snug text-destructive-foreground"
              >
                {setupFormError}
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Enter the 6-digit code sent to{" "}
              <span className="font-medium break-all text-foreground">{email}</span> and choose a
              password.
            </p>
            <div>
              <OtpInput
                value={setupOtp}
                onChange={(value) => {
                  setSetupOtp(value);
                  if (setupErrors.otp) {
                    setSetupErrors((prev) => ({ ...prev, otp: undefined }));
                  }
                }}
                disabled={setupBusy !== null}
                invalid={Boolean(setupErrors.otp)}
                describedBy={setupErrors.otp ? "set-password-otp-error" : undefined}
                label="Verification code"
              />
              <SettingsFieldError id="set-password-otp-error" message={setupErrors.otp} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="set-new-password" className={LABEL_CLASS}>
                  New password
                </Label>
                <PasswordInput
                  id="set-new-password"
                  name="new-password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  disabled={setupBusy !== null}
                  aria-invalid={Boolean(setupErrors.newPassword) || undefined}
                  aria-describedby={setupErrors.newPassword ? "set-new-password-error" : undefined}
                  value={setupPassword}
                  onChange={(event) => {
                    setSetupPassword(event.target.value);
                    if (setupErrors.newPassword) {
                      setSetupErrors((prev) => ({ ...prev, newPassword: undefined }));
                    }
                  }}
                  inputClassName={INPUT_CLASS}
                />
                <SettingsFieldError id="set-new-password-error" message={setupErrors.newPassword} />
              </div>
              <div>
                <Label htmlFor="set-confirm-password" className={LABEL_CLASS}>
                  Confirm password
                </Label>
                <PasswordInput
                  id="set-confirm-password"
                  name="confirm-password"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  disabled={setupBusy !== null}
                  aria-invalid={Boolean(setupErrors.confirmPassword) || undefined}
                  aria-describedby={
                    setupErrors.confirmPassword ? "set-confirm-password-error" : undefined
                  }
                  value={setupConfirm}
                  onChange={(event) => {
                    setSetupConfirm(event.target.value);
                    if (setupErrors.confirmPassword) {
                      setSetupErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  inputClassName={INPUT_CLASS}
                />
                <SettingsFieldError
                  id="set-confirm-password-error"
                  message={setupErrors.confirmPassword}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={setupBusy !== null}
                className="min-h-11 cursor-pointer gap-2 px-4 text-sm"
              >
                {setupBusy === "submit" ? (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : null}
                {setupBusy === "submit" ? "Setting password…" : "Set password"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={setupBusy !== null || cooldown.remaining > 0}
                onClick={() => void handleResendSetupCode()}
                className="min-h-11 cursor-pointer bg-muted px-4 text-sm text-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
              >
                {setupBusy === "resend"
                  ? "Sending…"
                  : cooldown.remaining > 0
                    ? `Resend in ${cooldown.remaining}s`
                    : "Resend code"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={setupBusy !== null}
                onClick={() => {
                  setShowSetup(false);
                  resetSetupState();
                }}
                className="min-h-11 cursor-pointer px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold text-foreground">Password</h3>
      <form onSubmit={handleChangePassword} noValidate className="mt-2 space-y-4">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl bg-destructive-muted px-3 py-3 text-xs leading-snug text-destructive-foreground"
          >
            {formError}
          </div>
        ) : null}
        <div>
          <Label htmlFor="account-current-password" className={LABEL_CLASS}>
            Current password
          </Label>
          <PasswordInput
            id="account-current-password"
            name="current-password"
            autoComplete="current-password"
            disabled={saving}
            aria-invalid={Boolean(errors.current) || undefined}
            aria-describedby={errors.current ? "account-current-password-error" : undefined}
            value={currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              setUpdated(false);
              if (errors.current) setErrors((prev) => ({ ...prev, current: undefined }));
            }}
            inputClassName={INPUT_CLASS}
          />
          <SettingsFieldError id="account-current-password-error" message={errors.current} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="account-new-password" className={LABEL_CLASS}>
              New password
            </Label>
            <PasswordInput
              id="account-new-password"
              name="new-password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              disabled={saving}
              aria-invalid={Boolean(errors.newPassword) || undefined}
              aria-describedby={errors.newPassword ? "account-new-password-error" : undefined}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setUpdated(false);
                if (errors.newPassword) {
                  setErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
              }}
              inputClassName={INPUT_CLASS}
            />
            <SettingsFieldError id="account-new-password-error" message={errors.newPassword} />
          </div>
          <div>
            <Label htmlFor="account-confirm-password" className={LABEL_CLASS}>
              Confirm new password
            </Label>
            <PasswordInput
              id="account-confirm-password"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              disabled={saving}
              aria-invalid={Boolean(errors.confirmPassword) || undefined}
              aria-describedby={
                errors.confirmPassword ? "account-confirm-password-error" : undefined
              }
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setUpdated(false);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              inputClassName={INPUT_CLASS}
            />
            <SettingsFieldError
              id="account-confirm-password-error"
              message={errors.confirmPassword}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={saving}
            className="min-h-11 cursor-pointer gap-2 px-4 text-sm"
          >
            {saving ? (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : null}
            {saving ? "Updating…" : "Update password"}
          </Button>
          {updated ? (
            <output className="text-xs font-medium text-success">Password updated.</output>
          ) : null}
        </div>
      </form>
    </div>
  );
}
