"use client"

import * as React from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  deleteAdminUser,
  getUsersErrorMessage,
} from "@/features/users/services/admin-users.service"
import { getUserLabel, type AdminUser } from "@/features/users/types"

type UserDeleteDialogProps = {
  user: AdminUser | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function UserDeleteDialog({
  user,
  open,
  onOpenChange,
  onDeleted,
}: UserDeleteDialogProps) {
  const [deleting, setDeleting] = React.useState(false)

  async function handleDelete() {
    if (!user) return
    setDeleting(true)
    try {
      await deleteAdminUser(user.uid)
      toast.success("User deleted")
      onOpenChange(false)
      onDeleted?.()
    } catch (err) {
      toast.error(getUsersErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this user?</AlertDialogTitle>
          <AlertDialogDescription>
            &ldquo;{user && getUserLabel(user)}&rdquo; will be removed from
            Firebase Auth and can no longer sign in. Data they created (tasks,
            customers, messages) is kept. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deleting}
            onClick={handleDelete}
          >
            {deleting && <Loader2Icon className="animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
