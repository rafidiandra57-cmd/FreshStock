import { NextRequest } from "next/server";
import { getDb, saveDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { clearAuthCookies, getAuthContext } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext(req);
    if (auth) {
      const db = getDb();
      const s = db.user_sessions.find((x) => x.id === auth.sessionId);
      if (s) { s.revokedAt = new Date().toISOString(); saveDb(db); }
      await writeAuditLog({ actorId: auth.userId, action: "LOGOUT", tableName: "user_sessions", recordId: auth.sessionId, newData: { revoked: true }, ipAddress: getClientIp(req) });
    }
    const res = apiSuccess({ loggedOut: true });
    clearAuthCookies(res);
    return res;
  } catch (err) { return handleRouteError(err); }
}
