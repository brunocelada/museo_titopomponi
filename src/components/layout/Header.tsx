import Link from "next/link";
import NavLinks from "./NavLinks";
import Image from "next/image";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        {/* Museum logo */}
        <Link
          href="/"
          className="flex items-center gap-4 text-4xl font-modula tracking-tight text-tertiary transition-colors hover:text-primary sm:text-3xl lg:text-5xl"
          aria-label="Museo Tito Pomponi - Inicio"
        >
          <span>Museo Tito Pomponi</span>
          <Image
            src="/images/logos/logo-cuadrados.png"
            alt="Museo Tito Pomponi"
            width={2457}
            height={945}
            className="h-20 w-20 object-contain sm:h-30 sm:w-30"
            priority
          />
        </Link>

        {/* Navigation */}
        <NavLinks />
      </div>
    </header>
  );
}
