"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API_URL } from "../lib/api";

type Role = "student" | "nastavnik" | "administrator";

export type NavKey = "home" | "materials" | "quizzes" | "student" | "admin";

type NavItem = { key: NavKey; href: string; label: string };

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  nastavnik: [
    { key: "home", href: "/", label: "Početna" },
    { key: "materials", href: "/materials", label: "Materijali" },
    { key: "quizzes", href: "/quizzes", label: "Kvizovi" },
  ],
  student: [{ key: "student", href: "/student", label: "Kvizovi" }],
  administrator: [{ key: "admin", href: "/admin", label: "Administracija" }],
};

const navBase = "border border-[#242424] px-4 py-2 text-sm font-medium";
const navActive = `${navBase} bg-[#242424] text-white`;
const navInactive = `${navBase} bg-[#f4f3ef] text-[#242424] hover:bg-[#eadfd2]`;

type AppHeaderProps = {
  active?: NavKey;
  backHref?: string;
  backLabel?: string;
};

export default function AppHeader({
  active,
  backHref,
  backLabel = "Nazad",
}: AppHeaderProps) {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; role: Role } | null>(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          credentials: "include",
        });
        setUser(response.ok ? await response.json() : null);
      } catch {
        setUser(null);
      }
    }

    void loadUser();
  }, []);

  async function logout() {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
    router.replace("/login");
  }

  return (
    <header className="mb-8 border-b border-[#b8a28d] pb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm uppercase tracking-[0.12em] text-neutral-700">
          AI Quiz Generator
        </p>

        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span className="font-medium">{user.name}</span>
            <button
              type="button"
              onClick={logout}
              className="border border-[#242424] px-3 py-1 hover:bg-[#eadfd2]"
            >
              Odjavi se
            </button>
          </div>
        )}
      </div>

      {user && (
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Glavna navigacija">
          {NAV_BY_ROLE[user.role].map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={active === item.key ? navActive : navInactive}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}

      {backHref && (
        <Link
          href={backHref}
          className="mt-4 inline-block border border-[#242424] bg-[#f4f3ef] px-3 py-1 text-sm hover:bg-[#eadfd2]"
        >
          ← {backLabel}
        </Link>
      )}
    </header>
  );
}
