"use client"

import * as React from "react"
import { format } from "date-fns"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  ShieldCheckIcon,
  UserCogIcon,
} from "lucide-react"
import {
  createColumnHelper,
  createSortedRowModel,
  FlexRender,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type SortDirection,
  type SortFn,
  type SortingState,
} from "@tanstack/react-table"

import { useAuth } from "@/components/auth-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  PROVIDER_LABELS,
  getUserLabel,
  type AdminUser,
} from "@/features/users/types"

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
})

const columnHelper = createColumnHelper<typeof features, AdminUser>()

/** Locale-aware so Vietnamese names sort correctly. */
const sortByText: SortFn<typeof features, AdminUser> = (rowA, rowB, columnId) =>
  String(rowA.getValue(columnId) ?? "").localeCompare(
    String(rowB.getValue(columnId) ?? ""),
    "vi",
    { sensitivity: "base" }
  )

/** ISO strings sort chronologically; never-signed-in users sort first. */
const sortByDate: SortFn<typeof features, AdminUser> = (rowA, rowB, columnId) =>
  String(rowA.getValue(columnId) ?? "").localeCompare(
    String(rowB.getValue(columnId) ?? "")
  )

const DEFAULT_SORTING: SortingState = [{ id: "createdAt", desc: true }]

const SORT_ICONS = {
  asc: <ArrowUpIcon />,
  desc: <ArrowDownIcon />,
} satisfies Record<SortDirection, React.ReactNode>

function SortableHeader({
  label,
  sorted,
  onToggle,
}: {
  label: string
  sorted: false | SortDirection
  onToggle?: (event: unknown) => void
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2 h-8 data-[sorted=false]:text-muted-foreground"
      data-sorted={!!sorted}
      onClick={onToggle}
    >
      {label}
      {sorted ? SORT_ICONS[sorted] : <ArrowUpDownIcon />}
    </Button>
  )
}

function formatDate(value: string | null) {
  return value ? format(new Date(value), "dd/MM/yyyy HH:mm") : "—"
}

function initials(user: AdminUser) {
  return getUserLabel(user).slice(0, 2).toUpperCase()
}

type UsersTableProps = {
  users: AdminUser[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onEdit: (user: AdminUser) => void
  onToggleDisabled: (user: AdminUser) => void
  onDelete: (user: AdminUser) => void
}

export function UsersTable({
  users,
  loading,
  error,
  onRetry,
  onEdit,
  onToggleDisabled,
  onDelete,
}: UsersTableProps) {
  const { user: currentUser } = useAuth()
  const [sorting, setSorting] = React.useState(DEFAULT_SORTING)

  const columns = React.useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((user) => getUserLabel(user), {
          id: "name",
          header: ({ column }) => (
            <SortableHeader
              label="User"
              sorted={column.getIsSorted()}
              onToggle={column.getToggleSortingHandler()}
            />
          ),
          sortFn: sortByText,
          cell: ({ row }) => {
            const user = row.original
            return (
              <div className="flex items-center gap-3">
                <Avatar className="size-8">
                  {user.photoURL && <AvatarImage src={user.photoURL} alt="" />}
                  <AvatarFallback>{initials(user)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {user.displayName || "—"}
                    {user.uid === currentUser?.uid && (
                      <span className="ml-1 text-muted-foreground">(you)</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email ?? user.phoneNumber ?? user.uid}
                  </p>
                </div>
              </div>
            )
          },
        }),
        columnHelper.accessor("providers", {
          header: "Sign-in",
          enableSorting: false,
          cell: ({ getValue }) => (
            <div className="flex flex-wrap gap-1">
              {getValue().map((provider) => (
                <Badge key={provider} variant="secondary">
                  {PROVIDER_LABELS[provider] ?? provider}
                </Badge>
              ))}
            </div>
          ),
        }),
        columnHelper.accessor("isAdmin", {
          header: "Role",
          enableSorting: false,
          cell: ({ row }) =>
            row.original.isAdmin ? (
              <Badge
                variant="outline"
                title={
                  row.original.adminViaEnv ? "Listed in ADMIN_EMAILS" : undefined
                }
              >
                <ShieldCheckIcon />
                Admin
              </Badge>
            ) : (
              <span className="text-muted-foreground">User</span>
            ),
        }),
        columnHelper.accessor("disabled", {
          header: "Status",
          enableSorting: false,
          cell: ({ row }) => (
            <div className="flex flex-col items-start gap-1">
              <Badge variant="outline" className="text-muted-foreground">
                <span
                  className={`size-2 rounded-full ${
                    row.original.disabled
                      ? "bg-destructive"
                      : "bg-green-500 dark:bg-green-400"
                  }`}
                />
                {row.original.disabled ? "Disabled" : "Active"}
              </Badge>
              {row.original.email && !row.original.emailVerified && (
                <span className="text-xs text-muted-foreground">
                  Email not verified
                </span>
              )}
            </div>
          ),
        }),
        columnHelper.accessor("createdAt", {
          header: ({ column }) => (
            <SortableHeader
              label="Created"
              sorted={column.getIsSorted()}
              onToggle={column.getToggleSortingHandler()}
            />
          ),
          sortFn: sortByDate,
          cell: ({ getValue }) => (
            <span className="text-muted-foreground">
              {formatDate(getValue())}
            </span>
          ),
        }),
        columnHelper.accessor("lastSignInAt", {
          header: ({ column }) => (
            <SortableHeader
              label="Last sign-in"
              sorted={column.getIsSorted()}
              onToggle={column.getToggleSortingHandler()}
            />
          ),
          sortFn: sortByDate,
          cell: ({ getValue }) => (
            <span className="text-muted-foreground">
              {formatDate(getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          cell: ({ row }) => {
            const isSelf = row.original.uid === currentUser?.uid
            return (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground data-open:bg-muted"
                    />
                  }
                >
                  <EllipsisVerticalIcon />
                  <span className="sr-only">Open menu</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => onEdit(row.original)}>
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={isSelf}
                    onClick={() => onToggleDisabled(row.original)}
                  >
                    {row.original.disabled ? "Enable" : "Disable"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isSelf}
                    onClick={() => onDelete(row.original)}
                  >
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )
          },
        }),
      ]),
    [currentUser, onEdit, onToggleDisabled, onDelete]
  )

  const table = useTable({
    features,
    data: users,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    enableSortingRemoval: false,
    getRowId: (row) => row.uid,
  })

  const columnCount = columns.length

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader className="bg-muted">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  className="first:pl-4 last:w-12"
                >
                  {header.isPlaceholder ? null : (
                    <FlexRender header={header} />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: 4 }, (_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={columnCount} className="px-4">
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            ))
          ) : error ? (
            <TableRow>
              <TableCell colSpan={columnCount} className="h-32 text-center">
                <p className="text-destructive">{error}</p>
                <Button variant="link" onClick={onRetry}>
                  Try again
                </Button>
              </TableCell>
            </TableRow>
          ) : table.getRowModel().rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columnCount} className="h-40 text-center">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <UserCogIcon className="size-8" />
                  No users found.
                </div>
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className={row.original.disabled ? "opacity-60" : undefined}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className="first:pl-4">
                    <FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
