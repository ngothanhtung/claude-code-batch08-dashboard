import "server-only"

import type { DecodedIdToken, UserRecord } from "firebase-admin/auth"
import { z } from "zod"

import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin"
import type { CreateUserInput, UpdateUserInput } from "@/features/users/schema"
import type { AdminUser, ApiErrorBody } from "@/features/users/types"

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message)
  }
}

/** Lowercased emails from `ADMIN_EMAILS` (comma separated). */
function getEnvAdminEmails() {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  )
}

function isEnvAdmin(email: string | null | undefined) {
  return !!email && getEnvAdminEmails().has(email.toLowerCase())
}

/**
 * Verifies the `Authorization: Bearer <Firebase ID token>` header and requires
 * an admin: the `admin` custom claim, or a verified email in `ADMIN_EMAILS`.
 * Revoked tokens are rejected, so demoting or disabling takes effect at once.
 */
export async function requireAdmin(request: Request): Promise<DecodedIdToken> {
  const match = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)
  if (!match) {
    throw new ApiError(401, "unauthenticated", "Sign in to continue.")
  }

  let token: DecodedIdToken
  try {
    token = await getAdminAuth().verifyIdToken(match[1], true)
  } catch {
    throw new ApiError(
      401,
      "unauthenticated",
      "Your session has expired. Sign in again."
    )
  }

  // An unverified email could belong to anyone who registered it first.
  const viaEnv = token.email_verified === true && isEnvAdmin(token.email)
  if (token.admin !== true && !viaEnv) {
    throw new ApiError(403, "permission-denied", "Only admins can manage users.")
  }
  return token
}

/** Turns any thrown value into a JSON error response. */
export function errorResponse(error: unknown) {
  let apiError: ApiError
  if (error instanceof ApiError) {
    apiError = error
  } else if (error instanceof z.ZodError) {
    apiError = new ApiError(
      400,
      "invalid-argument",
      error.issues[0]?.message ?? "Invalid request."
    )
  } else {
    apiError = fromAuthError(error)
  }
  if (apiError.status >= 500) console.error("Users API error", error)

  return Response.json(
    { error: { code: apiError.code, message: apiError.message } } satisfies ApiErrorBody,
    { status: apiError.status }
  )
}

function fromAuthError(error: unknown): ApiError {
  const code =
    typeof error === "object" && error && "code" in error
      ? String(error.code)
      : ""
  switch (code) {
    case "auth/user-not-found":
      return new ApiError(404, "not-found", "This user no longer exists.")
    case "auth/email-already-exists":
      return new ApiError(409, "already-exists", "This email is already in use.")
    case "auth/invalid-email":
      return new ApiError(400, "invalid-argument", "Enter a valid email address.")
    case "auth/invalid-password":
      return new ApiError(
        400,
        "invalid-argument",
        "Password must be at least 6 characters."
      )
    case "auth/invalid-display-name":
      return new ApiError(400, "invalid-argument", "Enter a valid name.")
  }
  return new ApiError(500, "internal", "Something went wrong on the server.")
}

/** Reads and parses a JSON body, answering 400 for malformed JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new ApiError(400, "invalid-argument", "The request body must be JSON.")
  }
}

function toIsoDate(value: string | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function toAdminUser(record: UserRecord): AdminUser {
  const adminViaEnv = !!record.emailVerified && isEnvAdmin(record.email)
  return {
    uid: record.uid,
    email: record.email ?? null,
    displayName: record.displayName ?? null,
    photoURL: record.photoURL ?? null,
    phoneNumber: record.phoneNumber ?? null,
    emailVerified: record.emailVerified,
    disabled: record.disabled,
    isAdmin: record.customClaims?.admin === true || adminViaEnv,
    adminViaEnv,
    providers: record.providerData.map((provider) => provider.providerId),
    createdAt: toIsoDate(record.metadata.creationTime),
    lastSignInAt: toIsoDate(record.metadata.lastSignInTime),
  }
}

/** Every Auth account, newest first. Pages through `listUsers` (max 1000). */
export async function listUsers() {
  const auth = getAdminAuth()
  const users: AdminUser[] = []
  let pageToken: string | undefined
  do {
    const page = await auth.listUsers(1000, pageToken)
    users.push(...page.users.map(toAdminUser))
    pageToken = page.pageToken
  } while (pageToken)

  return users.sort((a, b) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  )
}

/** Merges `admin` into the user's custom claims, keeping any others. */
async function setAdminClaim(record: UserRecord, isAdmin: boolean) {
  const claims = { ...record.customClaims }
  if (isAdmin) claims.admin = true
  else delete claims.admin
  await getAdminAuth().setCustomUserClaims(record.uid, claims)
}

export async function createUser(input: CreateUserInput) {
  const auth = getAdminAuth()
  const record = await auth.createUser({
    email: input.email,
    password: input.password,
    displayName: input.displayName || undefined,
    emailVerified: input.emailVerified,
  })
  if (input.isAdmin) {
    await setAdminClaim(record, true)
  }
  return toAdminUser(await auth.getUser(record.uid))
}

export async function updateUser(
  uid: string,
  input: UpdateUserInput,
  actor: DecodedIdToken
) {
  if (uid === actor.uid && (input.disabled === true || input.isAdmin === false)) {
    throw new ApiError(
      400,
      "failed-precondition",
      "You can't disable your own account or remove your own admin role."
    )
  }

  const auth = getAdminAuth()
  const { isAdmin, displayName, ...fields } = input
  let record = await auth.updateUser(uid, {
    ...fields,
    // An empty name removes it.
    ...(displayName !== undefined && { displayName: displayName || null }),
  })

  if (isAdmin !== undefined && isAdmin !== (record.customClaims?.admin === true)) {
    await setAdminClaim(record, isAdmin)
    record = await auth.getUser(uid)
  }

  // Sign the user out everywhere when they lose access, so existing ID tokens
  // stop working right away (the API checks for revocation). Not for your own
  // password change, which would sign you out of this page.
  if (
    input.disabled === true ||
    isAdmin === false ||
    (input.password && uid !== actor.uid)
  ) {
    await auth.revokeRefreshTokens(uid)
  }
  return toAdminUser(record)
}

export async function deleteUser(uid: string, actor: DecodedIdToken) {
  if (uid === actor.uid) {
    throw new ApiError(
      400,
      "failed-precondition",
      "You can't delete your own account."
    )
  }
  await getAdminAuth().deleteUser(uid)
  // Drop the public profile so the user disappears from assignee pickers.
  await getAdminDb().collection("users").doc(uid).delete()
}
