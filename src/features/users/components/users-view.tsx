"use client"

import * as React from "react"
import { PlusIcon, SearchIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { UserDeleteDialog } from "@/features/users/components/user-delete-dialog"
import { UserFormDialog } from "@/features/users/components/user-form-dialog"
import { UsersTable } from "@/features/users/components/users-table"
import {
  getAdminUsers,
  getUsersErrorMessage,
  updateAdminUser,
} from "@/features/users/services/admin-users.service"
import type { AdminUser } from "@/features/users/types"

type ListState = {
  users: AdminUser[]
  loading: boolean
  error: string | null
}

export function UsersView() {
  const [state, setState] = React.useState<ListState>({
    users: [],
    loading: true,
    error: null,
  })
  const [search, setSearch] = React.useState("")
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AdminUser | null>(null)
  const [deleting, setDeleting] = React.useState<AdminUser | null>(null)

  const loadUsers = React.useCallback(() => {
    return getAdminUsers()
      .then((users) => setState({ users, loading: false, error: null }))
      .catch((err) =>
        setState((current) => ({
          ...current,
          loading: false,
          error: getUsersErrorMessage(err),
        }))
      )
  }, [])

  React.useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const openEdit = React.useCallback((user: AdminUser) => {
    setEditing(user)
    setFormOpen(true)
  }, [])

  const toggleDisabled = React.useCallback(
    async (user: AdminUser) => {
      try {
        await updateAdminUser(user.uid, { disabled: !user.disabled })
        toast.success(user.disabled ? "User enabled" : "User disabled")
        loadUsers()
      } catch (err) {
        toast.error(getUsersErrorMessage(err))
      }
    },
    [loadUsers]
  )

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  const query = search.trim().toLowerCase()
  const visibleUsers = query
    ? state.users.filter((user) =>
        [user.displayName, user.email, user.phoneNumber, user.uid].some(
          (value) => value?.toLowerCase().includes(query)
        )
      )
    : state.users

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Users</h2>
          <p className="text-sm text-muted-foreground">
            Manage the accounts that can sign in to this app.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users..."
              className="w-56 pl-8"
            />
          </div>
          <Button onClick={openCreate}>
            <PlusIcon />
            New user
          </Button>
        </div>
      </div>

      <UsersTable
        users={visibleUsers}
        loading={state.loading}
        error={state.error}
        onRetry={() => {
          setState((current) => ({ ...current, loading: true }))
          loadUsers()
        }}
        onEdit={openEdit}
        onToggleDisabled={toggleDisabled}
        onDelete={setDeleting}
      />

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        user={editing}
        onSaved={loadUsers}
      />
      <UserDeleteDialog
        user={deleting}
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        onDeleted={loadUsers}
      />
    </div>
  )
}
