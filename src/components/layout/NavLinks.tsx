"use client";

import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { mainNavigation } from "@/config/navigation";

interface NavigationLinkProps {
  item: (typeof mainNavigation)[number];
  onClick: () => void;
}

function ActiveNavigationLink({ item, onClick }: NavigationLinkProps) {
  const pathname = usePathname();

  const isActive =
    pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors md:px-0 ${
        isActive ? "text-secondary" : "text-foreground hover:text-secondary"
      }`}
    >
      {item.label}
    </Link>
  );
}

export default function NavLinks() {
  const [isOpen, setIsOpen] = useState(false);

  const closeMenu = () => setIsOpen(false);

  return (
    <nav
      className="relative flex items-center"
      aria-label="Navegación principal"
    >
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="rounded-md p-2 text-foreground transition-colors hover:bg-surface md:hidden"
        aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={isOpen}
        aria-controls="main-navigation"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Navigation links */}
      <ul
        id="main-navigation"
        className={`${
          isOpen ? "flex" : "hidden"
        } absolute right-0 top-full mt-3 w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-lg border border-border bg-background p-3 shadow-lg md:static md:mt-0 md:flex md:w-auto md:max-w-none md:flex-row md:items-center md:gap-7 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
      >
        {mainNavigation.map((item) => (
          <li key={item.href}>
            <Suspense
              fallback={
                <Link
                  href={item.href}
                  onClick={closeMenu}
                  className="block rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:text-secondary md:px-0"
                >
                  {item.label}
                </Link>
              }
            >
              <ActiveNavigationLink item={item} onClick={closeMenu} />
            </Suspense>
          </li>
        ))}
      </ul>
    </nav>
  );
}
