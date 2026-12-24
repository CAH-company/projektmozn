import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { getAdmin } from "@/lib/server/auth";
import { login } from "../actions";

export const metadata: Metadata = { title: "Logowanie" };

export default async function Login() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-3xl font-bold">Panel administratora</h1>
      <ActionForm action={login} submit="Zaloguj się" pending="Logowanie…" className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-medium">E-mail</span>
          <input name="email" type="email" required autoComplete="username" className="field" />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Hasło</span>
          <input name="password" type="password" required autoComplete="current-password" className="field" />
        </label>
      </ActionForm>
    </div>
  );
}
