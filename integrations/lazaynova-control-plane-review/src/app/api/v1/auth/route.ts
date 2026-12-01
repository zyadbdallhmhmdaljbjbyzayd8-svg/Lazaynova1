import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { audit, clientIp, fail, ok, readJson, requestIdOf } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { hashPassword, newId, signJwt, verifyPassword } from "@/lib/security/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const ip = clientIp(req);
  const limit = consume(`auth:${ip ?? "local"}`, RULES.auth);
  if (!limit.allowed) return fail("RATE_LIMITED", "too many auth attempts", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);

  let body: { action?: string; email?: string; password?: string; name?: string };
  try {
    body = (await readJson(req, 8 * 1024)) as typeof body;
  } catch {
    return fail("INVALID_JSON", "request body must be valid JSON under 8 KiB", 400, undefined, rid);
  }
  const action = body.action === "register" ? "register" : "login";
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!EMAIL_RE.test(email)) return fail("INVALID_EMAIL", "a valid email is required", 400, undefined, rid);
  if (password.length < 8) return fail("WEAK_PASSWORD", "password must be at least 8 characters", 400, undefined, rid);

  if (action === "register") {
    const dup = await db.select({ id: users.id }).from(users).where(sql`${users.email} = ${email}`).limit(1);
    if (dup[0]) {
      await audit(email, "auth.register", "deny", "users", { reason: "duplicate" }, ip);
      return fail("EMAIL_TAKEN", "that email is already registered", 409, undefined, rid);
    }
    const id = newId("usr");
    await db.insert(users).values({
      id,
      email,
      name: (body.name ?? email.split("@")[0]).slice(0, 80),
      passwordHash: hashPassword(password),
      role: "operator",
    });
    await audit(email, "auth.register", "allow", `users:${id}`, undefined, ip);
    return ok({ user: { id, email }, token: signJwt({ sub: id, email, role: "operator" }, 3600) }, { status: 201, requestId: rid });
  }

  const rows = await db.select().from(users).where(sql`${users.email} = ${email}`).limit(1);
  const user = rows[0];
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await audit(email, "auth.login", "deny", "users", { reason: "bad_credentials" }, ip);
    return fail("BAD_CREDENTIALS", "email or password is incorrect", 401, undefined, rid);
  }
  await audit(email, "auth.login", "allow", `users:${user.id}`, { via: "password" }, ip);
  return ok(
    { user: { id: user.id, email: user.email, name: user.name, role: user.role }, token: signJwt({ sub: user.id, email: user.email, role: user.role }, 3600) },
    { requestId: rid },
  );
}
