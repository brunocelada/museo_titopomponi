import Link from "next/link";
import NavLinks from "./NavLinks";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        {/* Museum logo */}
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-tertiary transition-colors hover:text-secondary sm:text-xl"
          aria-label="Museo Tito Pomponi - Inicio"
        >
          Museo Tito Pomponi
        </Link>

        {/* Navigation */}
        <NavLinks />
      </div>
    </header>
  );
}
