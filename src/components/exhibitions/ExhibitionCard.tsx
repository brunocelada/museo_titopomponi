import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Image as ImageIcon,
  MapPin,
} from "lucide-react";

import type { Exhibition, ExhibitionStatus } from "@/types/exhibition";

interface ExhibitionCardProps {
  exhibition: Exhibition;
}

const statusLabels: Record<ExhibitionStatus, string> = {
  upcoming: "Próximamente",
  current: "En exposición",
  past: "Finalizada",
};

const statusStyles: Record<ExhibitionStatus, string> = {
  upcoming: "bg-secondary/10 text-secondary",
  current: "bg-primary/10 text-primary",
  past: "bg-surface text-foreground/60",
};

function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

type ExhibitionImage = NonNullable<Exhibition["coverImage"]>;

function getExhibitionImage(
  exhibition: Exhibition,
): ExhibitionImage | undefined {
  if (exhibition.coverImage) return exhibition.coverImage;

  return exhibition.media?.find(
    (asset): asset is ExhibitionImage => asset.type === "image",
  );
}

export default function ExhibitionCard({ exhibition }: ExhibitionCardProps) {
  const dateLabel = exhibition.endDate
    ? `Del ${formatDate(exhibition.startDate)} al ${formatDate(exhibition.endDate)}`
    : `Desde el ${formatDate(exhibition.startDate)}`;

  const image = getExhibitionImage(exhibition);

  return (
    <Link
      href={`/exhibitions/${exhibition.id}`}
      className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-4"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background transition-shadow duration-300 group-hover:shadow-lg">
        {/* Cover image */}
        <div className="relative aspect-[16/9] overflow-hidden bg-surface">
          {image ? (
            <Image
              src={image.src}
              alt={image.alt || exhibition.title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-primary">
              <ImageIcon size={40} strokeWidth={1.2} />

              <span className="text-sm">Imagen no disponible</span>
            </div>
          )}

          {/* Exhibition status */}
          <span
            className={`absolute left-3 top-3 rounded-md px-3 py-1 text-xs font-semibold backdrop-blur ${statusStyles[exhibition.status]}`}
          >
            {statusLabels[exhibition.status]}
          </span>
        </div>

        {/* Exhibition information */}
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-tertiary transition-colors group-hover:text-secondary">
              {exhibition.title}
            </h3>

            <p className="line-clamp-3 text-sm leading-relaxed text-foreground/75">
              {exhibition.description}
            </p>
          </div>

          {/* Date and location */}
          <div className="mt-auto space-y-2 border-t border-border pt-4">
            <div className="flex items-start gap-2 text-sm text-foreground/65">
              <CalendarDays
                size={16}
                className="mt-0.5 shrink-0 text-secondary"
              />

              <span>{dateLabel}</span>
            </div>

            {exhibition.location && (
              <div className="flex items-start gap-2 text-sm text-foreground/65">
                <MapPin size={16} className="mt-0.5 shrink-0 text-secondary" />

                <span>{exhibition.location}</span>
              </div>
            )}
          </div>

          {/* Details link */}
          <span className="inline-flex items-center gap-2 pt-1 text-sm font-semibold text-secondary">
            Conocer exposición
            <ArrowUpRight
              size={16}
              className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
            />
          </span>
        </div>
      </article>
    </Link>
  );
}
