import type { Metadata } from "next"

import { AppShell } from "@/components/app-shell"
import { RequireAuth } from "@/components/require-auth"

export const metadata: Metadata = {
  title: "Users",
}

export default function UsersLayout({ children }: LayoutProps<"/users">) {
  return (
    <RequireAuth>
      <AppShell title="Users">{children}</AppShell>
    </RequireAuth>
  )
}
