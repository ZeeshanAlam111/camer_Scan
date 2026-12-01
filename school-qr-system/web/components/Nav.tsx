"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

const LINKS = [
  { href: "/students", label: "Students" },
  { href: "/gate-activity", label: "Gate activity" },
  { href: "/setup", label: "Setup" },
];

export default function Nav() {
  const pathname = usePathname();
  const { logout, user } = useAuth();

  return (
    <nav className="w-56 shrink-0 border-r border-border bg-surface ledger-header flex flex-col">
      <div className="px-5 py-6 border-b border-border">
        <p className="font-display text-2xl text-register">Registry</p>
      </div>
      <ul className="flex-1 px-2 py-4 space-y-1">
        {LINKS.map((link) => {
          const active = pathname?.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`block rounded-md px-3 py-2 text-sm font-medium ${
                  active
                    ? "bg-register text-white"
                    : "text-ink-muted hover:bg-bg hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="px-5 py-4 border-t border-border">
        <p className="text-xs text-ink-muted truncate mb-2">{user?.email}</p>
        <button
          onClick={() => logout()}
          className="text-xs font-medium text-deny hover:underline"
        >
          Sign out
        </button>
      </div>
    </nav>
  );
}
