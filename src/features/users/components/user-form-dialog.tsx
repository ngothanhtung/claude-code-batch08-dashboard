"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { Controller, useForm, type Control } from "react-hook-form"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  userFormDefaults,
  userFormSchema,
  type UpdateUserInput,
  type UserFormValues,
} from "@/features/users/schema"
import {
  createAdminUser,
  getUsersErrorMessage,
  updateAdminUser,
} from "@/features/users/services/admin-users.service"
import type { AdminUser } from "@/features/users/types"

type UserFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The user to edit. Omit to create a new user. */
  user?: AdminUser | null
  onSaved?: () => void
}

export function UserFormDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: UserFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? "Edit user" : "New user"}</DialogTitle>
          <DialogDescription>
            {user
              ? "Update the Firebase Auth account."
              : "Create an email/password account in Firebase Auth."}
          </DialogDescription>
        </DialogHeader>
        {/* Remounts with fresh values every time the dialog opens. */}
        <UserForm
          key={user?.uid ?? "new"}
          user={user}
          onSaved={() => {
            onOpenChange(false)
            onSaved?.()
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function toFormValues(user?: AdminUser | null): UserFormValues {
  if (!user) return userFormDefaults
  return {
    email: user.email ?? "",
    password: "",
    displayName: user.displayName ?? "",
    emailVerified: user.emailVerified,
    disabled: user.disabled,
    isAdmin: user.isAdmin,
  }
}

/** Only the fields that changed, so untouched values are never rewritten. */
function getChanges(user: AdminUser, values: UserFormValues) {
  const initial = toFormValues(user)
  const changes: UpdateUserInput = {}
  if (values.email !== initial.email) changes.email = values.email
  if (values.password) changes.password = values.password
  if (values.displayName !== initial.displayName) {
    changes.displayName = values.displayName
  }
  if (values.emailVerified !== initial.emailVerified) {
    changes.emailVerified = values.emailVerified
  }
  if (values.disabled !== initial.disabled) changes.disabled = values.disabled
  if (values.isAdmin !== initial.isAdmin) changes.isAdmin = values.isAdmin
  return changes
}

function UserForm({
  user,
  onSaved,
}: {
  user?: AdminUser | null
  onSaved: () => void
}) {
  const { user: currentUser } = useAuth()
  const isSelf = !!user && user.uid === currentUser?.uid
  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: toFormValues(user),
  })
  const { isSubmitting, errors } = form.formState

  async function onSubmit(values: UserFormValues) {
    try {
      if (user) {
        const changes = getChanges(user, values)
        if (Object.keys(changes).length > 0) {
          await updateAdminUser(user.uid, changes)
        }
        toast.success("User updated")
      } else {
        if (!values.password) {
          form.setError("password", { message: "Password is required." })
          return
        }
        await createAdminUser({
          email: values.email,
          password: values.password,
          displayName: values.displayName,
          emailVerified: values.emailVerified,
          isAdmin: values.isAdmin,
        })
        toast.success("User created")
      }
      onSaved()
    } catch (err) {
      form.setError("root", { message: getUsersErrorMessage(err) })
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <Controller
          name="displayName"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="user-name">Name</FieldLabel>
              <Input
                {...field}
                id="user-name"
                placeholder="Nguyễn Văn Tuấn"
                aria-invalid={fieldState.invalid}
                autoFocus
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="user-email">Email</FieldLabel>
              <Input
                {...field}
                id="user-email"
                type="email"
                placeholder="user@example.com"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="user-password">
                {user ? "New password" : "Password"}
              </FieldLabel>
              <Input
                {...field}
                id="user-password"
                type="password"
                autoComplete="new-password"
                placeholder={user ? "Leave empty to keep the current one" : ""}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <CheckboxField
          control={form.control}
          name="emailVerified"
          label="Email verified"
        />
        <CheckboxField
          control={form.control}
          name="isAdmin"
          label="Admin"
          description={
            user?.adminViaEnv
              ? "Listed in ADMIN_EMAILS, so this can't be turned off here."
              : isSelf
                ? "You can't remove your own admin role."
                : "Can open this page and manage every user."
          }
          disabled={user?.adminViaEnv || isSelf}
        />
        {user && (
          <CheckboxField
            control={form.control}
            name="disabled"
            label="Disabled"
            description={
              isSelf
                ? "You can't disable your own account."
                : "Blocks sign-in and signs the user out everywhere."
            }
            disabled={isSelf}
          />
        )}
        {errors.root && <FieldError>{errors.root.message}</FieldError>}
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancel
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2Icon className="animate-spin" />}
            {user ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}

function CheckboxField({
  control,
  name,
  label,
  description,
  disabled,
}: {
  control: Control<UserFormValues>
  name: "emailVerified" | "isAdmin" | "disabled"
  label: string
  description?: string
  disabled?: boolean
}) {
  const id = `user-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Field orientation="horizontal" data-disabled={disabled || undefined}>
          <Checkbox
            id={id}
            checked={field.value}
            onCheckedChange={(checked) => field.onChange(checked)}
            disabled={disabled}
          />
          <FieldContent>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {description && <FieldDescription>{description}</FieldDescription>}
          </FieldContent>
        </Field>
      )}
    />
  )
}
