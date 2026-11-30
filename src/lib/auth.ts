// Кто делает запрос: фронт передаёт access token Supabase в заголовке Authorization: Bearer <token>.
import { getAdmin, HttpError } from "./supabase";

export interface AuthUser { id: string; name: string }

export async function getUser(req: Request): Promise<AuthUser | null> {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const db = getAdmin();
  if (!db) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Сессия истекла, войдите снова");
  const u = data.user;
  const name = (u.user_metadata?.name as string) || u.email?.split("@")[0] || "Житель";
  // профиль обычно создаёт триггер; на случай старых пользователей — создаём здесь
  await db.from("profiles").upsert({ id: u.id, name }, { onConflict: "id", ignoreDuplicates: true });
  return { id: u.id, name };
}

export async function requireUser(req: Request): Promise<AuthUser> {
  const u = await getUser(req);
  if (!u) throw new HttpError(401, "Нужно войти");
  return u;
}
