import { createUserSchema } from "@/features/users/schema"
import {
  createUser,
  errorResponse,
  listUsers,
  readJson,
  requireAdmin,
} from "@/features/users/server/admin-users"

/** GET /api/users → 200 `{ users: AdminUser[] }` */
export async function GET(request: Request) {
  try {
    await requireAdmin(request)
    return Response.json({ users: await listUsers() })
  } catch (error) {
    return errorResponse(error)
  }
}

/** POST /api/users `CreateUserInput` → 201 `{ user: AdminUser }` */
export async function POST(request: Request) {
  try {
    await requireAdmin(request)
    const input = createUserSchema.parse(await readJson(request))
    return Response.json({ user: await createUser(input) }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}
