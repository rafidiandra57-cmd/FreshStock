import { NextRequest } from "next/server";
import { apiError } from "./api";
import { AuthContext, getAuthContext } from "./auth";

export async function requireAuth(req: NextRequest): Promise<{ auth: AuthContext; errorResponse: null } | { auth: null; errorResponse: Response }> {
  const auth = await getAuthContext(req);
  if (!auth) return { auth: null, errorResponse: apiError("UNAUTHORIZED", "Sesi tidak valid. Silakan login kembali.", 401) };
  return { auth, errorResponse: null };
}

export async function requirePermission(req: NextRequest, permissionCode: string) {
  const res = await requireAuth(req);
  if (res.errorResponse) return res;
  if (!res.auth.permissions.includes(permissionCode) && res.auth.roleCode !== "admin") {
    return { auth: null, errorResponse: apiError("FORBIDDEN", `Akses ditolak untuk izin '${permissionCode}'.`, 403) };
  }
  return res;
}
