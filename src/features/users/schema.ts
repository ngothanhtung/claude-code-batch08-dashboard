import { z } from "zod"

const email = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .pipe(z.email("Enter a valid email address."))

// Firebase Auth rejects passwords shorter than 6 characters.
const password = z
  .string()
  .min(6, "Password must be at least 6 characters.")
  .max(128, "Password must be at most 128 characters.")

const displayName = z
  .string()
  .trim()
  .max(100, "Name must be at most 100 characters.")

/** Body of `POST /api/users`. */
export const createUserSchema = z.object({
  email,
  password,
  displayName,
  emailVerified: z.boolean(),
  isAdmin: z.boolean(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>

/** Body of `PATCH /api/users/{uid}`. Every field is optional. */
export const updateUserSchema = z
  .object({
    email,
    password,
    displayName,
    emailVerified: z.boolean(),
    disabled: z.boolean(),
    isAdmin: z.boolean(),
  })
  .partial()
  .strict()

export type UpdateUserInput = z.infer<typeof updateUserSchema>

/**
 * The user form. `password` is optional when editing: leave it empty to keep
 * the current one.
 */
export const userFormSchema = z.object({
  email,
  password: z.union([z.literal(""), password]),
  displayName,
  emailVerified: z.boolean(),
  disabled: z.boolean(),
  isAdmin: z.boolean(),
})

export type UserFormValues = z.infer<typeof userFormSchema>

export const userFormDefaults: UserFormValues = {
  email: "",
  password: "",
  displayName: "",
  emailVerified: false,
  disabled: false,
  isAdmin: false,
}
