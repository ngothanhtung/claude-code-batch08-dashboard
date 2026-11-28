import { updateUserSchema } from "@/features/users/schema"
import {
  deleteUser,
  errorResponse,
  readJson,
  requireAdmin,
  updateUser,
} from "@/features/users/server/admin-users"

/** PATCH /api/users/{uid} `UpdateUserInput` → 200 `{ user: AdminUser }` */
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/users/[uid]">
) {
  try {
    const actor = await requireAdmin(request)
    const { uid } = await ctx.params
    const input = updateUserSchema.parse(await readJson(request))
    return Response.json({ user: await updateUser(uid, input, actor) })
  } catch (error) {
    return errorResponse(error)
  }
}

/** DELETE /api/users/{uid} → 204 */
export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/users/[uid]">
) {
  try {
    const actor = await requireAdmin(request)
    const { uid } = await ctx.params
    await deleteUser(uid, actor)
    return new Response(null, { status: 204 })
  } catch (error) {
    return errorResponse(error)
  }
}
