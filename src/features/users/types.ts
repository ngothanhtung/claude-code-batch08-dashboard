/** Public profile stored in `users/{uid}`, written on every sign-in. */
export type UserProfile = {
  uid: string
  displayName: string | null
  email: string | null
  photoURL: string | null
}

export function getUserLabel(user: Pick<UserProfile, "displayName" | "email">) {
  return user.displayName || user.email || "Unknown user"
}

/**
 * A Firebase Auth account as returned by the `/api/users` routes (Admin SDK).
 * Dates are ISO strings so the shape survives JSON.
 */
export type AdminUser = {
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
  phoneNumber: string | null
  emailVerified: boolean
  disabled: boolean
  /** Has the `admin` custom claim or is listed in `ADMIN_EMAILS`. */
  isAdmin: boolean
  /** Admin because of `ADMIN_EMAILS`; the claim can't revoke that. */
  adminViaEnv: boolean
  /** Sign-in provider ids, e.g. `password`, `google.com`. */
  providers: string[]
  createdAt: string | null
  lastSignInAt: string | null
}

/** Error body returned by every `/api/users` route. */
export type ApiErrorBody = {
  error: { code: string; message: string }
}

export const PROVIDER_LABELS: Record<string, string> = {
  password: "Email",
  "google.com": "Google",
  "apple.com": "Apple",
  phone: "Phone",
}
