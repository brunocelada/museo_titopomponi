import Link from "next/link";
import { mainNavigation } from "@/config/navigation";

export default function NavFooter() {
  return (
    <nav aria-label="Navegación del pie de página">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
        {mainNavigation.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="text-sm text-foreground/75 transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
