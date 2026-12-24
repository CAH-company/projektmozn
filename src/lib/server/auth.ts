import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "../db";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Tylko `next dev` na lokalnej bazie: panel działa bez logowania. */
export const localAdmin = process.env.NODE_ENV === "development" && !process.env.DATABASE_URL && !url;

export async function supabase() {
  if (!url || !key) throw new Error("Brak zmiennych NEXT_PUBLIC_SUPABASE_URL i NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Komponent serwerowy nie może zapisać ciasteczek; sesję odświeża proxy.ts.
        }
      },
    },
  });
}

/** E-mail zalogowanego admina albo null. */
export const getAdmin = cache(async (): Promise<string | null> => {
  if (localAdmin) return "lokalnie";
  if (!url || !key) return null;
  const { data } = await (await supabase()).auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  const [row] = await query<{ email: string }>("select email from admins where lower(email) = lower($1)", [user.email]);
  return row?.email ?? null;
});

/** Wywoływać na początku każdej strony i każdej akcji panelu. */
export async function requireAdmin(): Promise<string> {
  return (await getAdmin()) ?? redirect("/admin/login");
}
