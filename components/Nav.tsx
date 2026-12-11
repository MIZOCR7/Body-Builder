"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", icon: "M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/workout", label: "Train", icon: "M6 7v10M18 7v10M4 9v6M20 9v6M6 12h12" },
  { href: "/library", label: "Library", icon: "M4 5h4v14H4zM10 5h4v14h-4zM16 6l3.5 13" },
  { href: "/progress", label: "Progress", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/learn", label: "Learn", icon: "M12 4l9 4-9 4-9-4zM4 12l8 3.5 8-3.5M4 16l8 3.5 8-3.5" },
];

function Icon({ path, className = "" }: { path: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={path} />
    </svg>
  );
}

export function Nav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.split("/").slice(0, 2).join("/"));

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line/70 glass">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-sm font-bold text-[#0a0d02] transition group-hover:bg-[#d6ff5e]">
              GC
            </span>
            <span className="display text-sm font-semibold tracking-[0.16em] sm:text-base">
              GYM COMPANION
            </span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link"
                data-active={isActive(link.href)}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/workout"
            className="btn btn-accent btn-sm md:hidden"
            aria-label="Open the workout plan"
          >
            Train
          </Link>
        </div>
      </header>

      {/* Phone tab bar: large icons, safe-area aware. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line/70 glass md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Main"
      >
        <div className="grid grid-cols-5">
          {LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[3.6rem] flex-col items-center justify-center gap-1.5 text-[0.68rem] font-medium tracking-wide ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <Icon path={link.icon} className="h-6 w-6" />
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
