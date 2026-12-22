import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";

import SectionTitle from "@/components/ui/SectionTitle";
import CollectionItemCard from "@/components/collections/CollectionItemCard";

import { exhibitions } from "@/data/exhibitions";
import { collectionItems } from "@/data/collection-items";

import type { Exhibition, ExhibitionStatus } from "@/types/exhibition";

import type { MediaAsset } from "@/types/media";
import MediaGallery from "@/components/media/MediaGallery";

interface ExhibitionPageProps {
  params: Promise<{ id: string }>;
}

const statusLabels: Record<ExhibitionStatus, string> = {
  upcoming: "Próximamente",
  current: "En exposición",
  past: "Exposición finalizada",
};

const statusStyles: Record<ExhibitionStatus, string> = {
  upcoming: "bg-secondary/10 text-secondary",
  current: "bg-primary/10 text-primary",
  past: "bg-surface text-foreground/65",
};

function getExhibition(id: string) {
  return exhibitions.find(
    (exhibition) =>
      exhibition.id === id && exhibition.publicationStatus === "published",
  );
}

function getExhibitionPreviewImage(exhibition: Exhibition) {
  if (exhibition.coverImage) {
    return exhibition.coverImage;
  }

  return exhibition.media?.find(
    (asset): asset is Extract<MediaAsset, { type: "image" }> =>
      asset.type === "image",
  );
}

function formatDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) return date;

  const [, year, month, day] = match;

  const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

// SEO metadata
export async function generateMetadata({
  params,
}: ExhibitionPageProps): Promise<Metadata> {
  const { id } = await params;
  const exhibition = getExhibition(id);

  if (!exhibition) {
    return {
      title: "Exposición no encontrada",
    };
  }

  return {
    title: exhibition.title,
    description: exhibition.description,
  };
}

export default async function ExhibitionPage({ params }: ExhibitionPageProps) {
  const { id } = await params;
  const exhibition = getExhibition(id);

  if (!exhibition) {
    notFound();
  }

  const previewImage = getExhibitionPreviewImage(exhibition);
  const media = exhibition.media ?? [];

  // Find related collection items
  const relatedItems = (exhibition.relatedCollectionItemIds ?? []).flatMap(
    (itemId) => {
      const item = collectionItems.find(
        (collectionItem) => collectionItem.id === itemId,
      );

      return item && item.publicationStatus === "published" ? [item] : [];
    },
  );

  const dateLabel = exhibition.endDate
    ? `Del ${formatDate(exhibition.startDate)} al ${formatDate(exhibition.endDate)}`
    : `Desde el ${formatDate(exhibition.startDate)}`;

  return (
    <main className="min-h-full">
      {/* Exhibition header */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/exhibitions"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a las exposiciones
          </Link>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded-md px-3 py-1 text-xs font-semibold ${statusStyles[exhibition.status]}`}
              >
                {statusLabels[exhibition.status]}
              </span>

              {exhibition.code && (
                <span className="text-xs text-foreground/60">
                  Código: {exhibition.code}
                </span>
              )}
            </div>

            <h1 className="max-w-4xl text-3xl font-bold tracking-tight text-tertiary sm:text-4xl lg:text-5xl">
              {exhibition.title}
            </h1>

            <p className="max-w-3xl text-base leading-relaxed text-foreground/75 sm:text-lg">
              {exhibition.description}
            </p>
          </div>
        </div>
      </section>

      {/* Main exhibition information */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[2fr_1fr]">
          {/* Cover image */}
          <div>
            {previewImage ? (
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-surface">
                <Image
                  src={previewImage.src}
                  alt={previewImage.alt || exhibition.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[16/9] items-center justify-center rounded-xl border border-border bg-surface">
                <p className="text-sm text-foreground/60">
                  Imagen de la exposición no disponible.
                </p>
              </div>
            )}

            {previewImage?.caption && (
              <p className="mt-3 text-sm text-foreground/60">
                {previewImage.caption}
              </p>
            )}
          </div>

          {/* Exhibition details */}
          <aside className="h-fit rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-tertiary">
              Información de la exposición
            </h2>

            <dl className="mt-6 space-y-6">
              <div>
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  <CalendarDays size={15} />
                  Fecha
                </dt>

                <dd className="mt-2 text-sm leading-relaxed text-foreground">
                  {dateLabel}
                </dd>
              </div>

              {exhibition.location && (
                <div>
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground/55">
                    <MapPin size={15} />
                    Ubicación
                  </dt>

                  <dd className="mt-2 text-sm text-foreground">
                    {exhibition.location}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Recursos multimedia
                </dt>

                <dd className="mt-2 text-sm text-foreground">{media.length}</dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Elementos del catálogo relacionados
                </dt>

                <dd className="mt-2 text-sm text-foreground">
                  {relatedItems.length}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* Exhibition media gallery */}
      {media.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-10 max-w-3xl">
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-secondary">
              Archivo y patrimonio
            </p>

            <h2 className="text-3xl font-semibold tracking-tight text-tertiary sm:text-4xl">
              Registro de la exposición
            </h2>

            <p className="mt-3 text-base leading-relaxed text-foreground/70">
              Fotografías, videos, documentos y otros materiales relacionados
              con esta exposición.
            </p>
          </div>

          <MediaGallery media={media} />
        </section>
      )}

      {/* Related collection items */}
      {relatedItems.length > 0 && (
        <section className="border-t border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <SectionTitle
              eyebrow="Archivo y patrimonio"
              title="Elementos relacionados"
              description="Descubrí fotografías, documentos y objetos históricos vinculados con esta exposición."
            />

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedItems.map((item) => (
                <CollectionItemCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Return link */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          href="/exhibitions"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
        >
          <ArrowLeft size={16} />
          Volver a todas las exposiciones
        </Link>
      </section>
    </main>
  );
}
