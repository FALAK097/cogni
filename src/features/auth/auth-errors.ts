export type AuthErrorLike = {
  code?: string | null;
  message?: string | null;
  status?: number | null;
};

export function isEmailNotVerifiedError(error: AuthErrorLike | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "EMAIL_NOT_VERIFIED") return true;
  const message = error.message?.toLowerCase() ?? "";
  return error.status === 403 && message.includes("email") && message.includes("verif");
}

export function getAuthErrorMessage(
  error: AuthErrorLike | null | undefined,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!error) return fallback;

  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Incorrect email or password.";
    case "EMAIL_NOT_VERIFIED":
      return "Verify your email address to continue.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Password must be at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      return "Password must be 128 characters or fewer.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_PASSWORD":
      return "Your current password is incorrect.";
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "Set a password with an email code first.";
    case "INVALID_OTP":
      return "That code isn't right. Check your email and try again.";
    case "OTP_EXPIRED":
      return "This code has expired. Request a new one.";
    case "TOO_MANY_ATTEMPTS":
      return "Too many attempts. Request a new code.";
    case "TOO_MANY_REQUESTS":
      return "Too many requests. Wait a moment and try again.";
    default:
      break;
  }

  if (error.status === 429) {
    return "Too many requests. Wait a moment and try again.";
  }

  const message = error.message?.trim();
  if (!message) return fallback;
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid email or password")) return "Incorrect email or password.";
  if (normalized.includes("email not verified")) return "Verify your email address to continue.";
  if (normalized.includes("already exists")) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (normalized.includes("password too short") || normalized.includes("password is too short")) {
    return "Password must be at least 8 characters.";
  }
  if (normalized.includes("password too long") || normalized.includes("password is too long")) {
    return "Password must be 128 characters or fewer.";
  }
  if (normalized.includes("invalid otp")) {
    return "That code isn't right. Check your email and try again.";
  }
  if (normalized.includes("otp expired")) {
    return "This code has expired. Request a new one.";
  }
  if (normalized.includes("too many attempts")) {
    return "Too many attempts. Request a new code.";
  }
  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("try again later")
  ) {
    return "Too many requests. Wait a moment and try again.";
  }

  return message;
}
