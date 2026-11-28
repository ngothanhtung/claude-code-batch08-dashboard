import { auth } from "@/lib/firebase"
import type { CreateUserInput, UpdateUserInput } from "@/features/users/schema"
import type { AdminUser, ApiErrorBody } from "@/features/users/types"

/** Error returned by the `/api/users` routes. */
export class UsersApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message)
  }
}

/** Calls an `/api/users` route with the signed-in user's ID token. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const user = auth.currentUser
  if (!user) {
    throw new UsersApiError(401, "unauthenticated", "Sign in to continue.")
  }
  const token = await user.getIdToken()
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body && { "Content-Type": "application/json" }),
    },
  })
  if (response.status === 204) return undefined as T

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = (body as ApiErrorBody | null)?.error
    throw new UsersApiError(
      response.status,
      error?.code ?? "unknown",
      error?.message ?? "Something went wrong."
    )
  }
  return body as T
}

export async function getAdminUsers() {
  const { users } = await request<{ users: AdminUser[] }>("/api/users")
  return users
}

export async function createAdminUser(input: CreateUserInput) {
  const { user } = await request<{ user: AdminUser }>("/api/users", {
    method: "POST",
    body: JSON.stringify(input),
  })
  return user
}

export async function updateAdminUser(uid: string, input: UpdateUserInput) {
  const { user } = await request<{ user: AdminUser }>(
    `/api/users/${encodeURIComponent(uid)}`,
    { method: "PATCH", body: JSON.stringify(input) }
  )
  return user
}

export async function deleteAdminUser(uid: string) {
  await request<void>(`/api/users/${encodeURIComponent(uid)}`, {
    method: "DELETE",
  })
}

export function getUsersErrorMessage(error: unknown) {
  if (error instanceof UsersApiError) return error.message
  if (error instanceof TypeError) {
    return "Can't reach the server. Check your connection."
  }
  return error instanceof Error ? error.message : "Something went wrong."
}
