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
      className={`block rounded-md px-4 py-4 text-sm lg:text-lg font-medium transition-colors md:px-0 ${
        isActive
          ? "text-tertiary font-bold hover:text-secondary"
          : "text-foreground hover:text-secondary"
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
    <nav className="flex items-center" aria-label="Navegación principal">
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex size-10 items-center justify-center rounded-md text-foreground transition-colors hover:bg-surface md:hidden"
        aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={isOpen}
        aria-controls="main-navigation"
      >
        <span className="relative flex size-6 items-center justify-center">
          <Menu
            size={24}
            aria-hidden="true"
            className={`absolute transition-all duration-300 ease-in-out ${
              isOpen
                ? "rotate-90 scale-75 opacity-0"
                : "rotate-0 scale-100 opacity-100"
            }`}
          />

          <X
            size={24}
            aria-hidden="true"
            className={`absolute transition-all duration-300 ease-in-out ${
              isOpen
                ? "rotate-0 scale-100 opacity-100"
                : "-rotate-90 scale-75 opacity-0"
            }`}
          />
        </span>
      </button>

      {/* Navigation links */}
      <ul
        id="main-navigation"
        className={`absolute left-0 right-0 top-full z-50 w-full
  flex flex-col gap-1 border-b border-border bg-white p-3 shadow-lg
  transition-[opacity,transform,visibility] duration-300 ease-in-out
  ${
    isOpen
      ? "visible translate-y-0 opacity-100 pointer-events-auto"
      : "invisible -translate-y-2 opacity-0 pointer-events-none"
  }
  md:visible md:static md:mt-0 md:flex md:w-auto md:flex-row
  md:items-center md:gap-7 md:rounded-none md:border-0
  md:bg-transparent md:p-0 md:shadow-none md:translate-y-0
  md:opacity-100 md:pointer-events-auto md:transition-none`}
      >
        {mainNavigation.map((item) => (
          <li key={item.href}>
            <Suspense
              fallback={
                <Link
                  href={item.href}
                  onClick={closeMenu}
                  className="block rounded-md px-3 py-2 text-sm lg:text-lg font-medium text-foreground transition-colors hover:text-secondary md:px-0"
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
