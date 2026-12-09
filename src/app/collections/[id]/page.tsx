import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Music, Download } from "lucide-react";

import { collectionItems } from "@/data/collection-items";
import type { CollectionItemType } from "@/types/collection-item";
import type { MediaAsset } from "@/types/media";

interface CollectionItemPageProps {
  params: Promise<{ id: string }>;
}

const typeLabels: Record<CollectionItemType, string> = {
  artwork: "Obra de arte",
  photograph: "Fotografía",
  video: "Video",
  document: "Documento",
  audio: "Audio",
  object: "Objeto histórico",
  other: "Otro",
};

function getCollectionItem(id: string) {
  return collectionItems.find((item) => item.id === id);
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
}: CollectionItemPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = getCollectionItem(id);

  if (!item) {
    return {
      title: "Elemento no encontrado",
    };
  }

  return {
    title: item.title,
    description: item.description,
  };
}

// Individual media renderer
function MediaViewer({ media }: { media: MediaAsset }) {
  switch (media.type) {
    case "image":
      return (
        <figure className="space-y-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface">
            <Image
              src={media.src}
              alt={media.alt}
              fill
              sizes="(max-width: 768px) 100vw, 80vw"
              className="object-contain"
            />
          </div>

          {media.caption && (
            <figcaption className="text-sm text-foreground/65">
              {media.caption}
            </figcaption>
          )}
        </figure>
      );

    case "video":
      return (
        <figure className="space-y-2">
          <video
            controls
            preload="metadata"
            poster={media.poster}
            className="aspect-video w-full rounded-lg bg-black"
          >
            <source src={media.src} />
            Tu navegador no admite la reproducción de videos.
          </video>

          {media.caption && (
            <figcaption className="text-sm text-foreground/65">
              {media.caption}
            </figcaption>
          )}
        </figure>
      );

    case "audio":
      return (
        <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-3">
            <Music size={22} className="text-secondary" />
            <span className="font-medium text-tertiary">Archivo de audio</span>
          </div>

          <audio controls preload="metadata" className="w-full">
            <source src={media.src} />
            Tu navegador no admite la reproducción de audio.
          </audio>

          {media.caption && (
            <p className="text-sm text-foreground/65">{media.caption}</p>
          )}
        </div>
      );

    case "document":
      return (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <FileText size={28} className="shrink-0 text-secondary" />

            <div>
              <p className="font-medium text-tertiary">Documento</p>

              {media.caption && (
                <p className="mt-1 text-sm text-foreground/65">
                  {media.caption}
                </p>
              )}
            </div>
          </div>

          <a
            href={media.src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            Abrir documento
            <Download size={16} />
          </a>
        </div>
      );
  }
}

export default async function CollectionItemPage({
  params,
}: CollectionItemPageProps) {
  const { id } = await params;
  const item = getCollectionItem(id);

  if (!item) {
    notFound();
  }

  return (
    <main className="min-h-full">
      {/* Page header */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/collections"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a las colecciones
          </Link>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-md bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                {typeLabels[item.type]}
              </span>

              <span className="text-xs text-foreground/60">
                Código: {item.code}
              </span>
            </div>

            <h1 className="max-w-4xl text-3xl font-bold tracking-tight text-tertiary sm:text-4xl lg:text-5xl">
              {item.title}
            </h1>

            <p className="max-w-3xl text-base leading-relaxed text-foreground/75 sm:text-lg">
              {item.description}
            </p>
          </div>
        </div>
      </section>

      {/* Main information */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[2fr_1fr]">
          {/* Media gallery */}
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-tertiary">
                Material del archivo
              </h2>

              <p className="mt-2 text-sm text-foreground/65">
                Fotografías, videos y documentos relacionados con este elemento.
              </p>
            </div>

            {item.media && item.media.length > 0 ? (
              <div className="space-y-8">
                {item.media.map((media) => (
                  <MediaViewer key={media.id} media={media} />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-surface px-6 py-16 text-center">
                <FileText size={36} className="mx-auto text-primary" />

                <p className="mt-4 font-medium text-tertiary">
                  No hay archivos multimedia disponibles.
                </p>

                <p className="mt-2 text-sm text-foreground/65">
                  Próximamente incorporaremos material relacionado con este
                  elemento.
                </p>
              </div>
            )}
          </div>

          {/* Metadata sidebar */}
          <aside className="h-fit rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-tertiary">
              Información del elemento
            </h2>

            <dl className="mt-6 space-y-5">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Código interno
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {item.code}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Categoría
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {item.category}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Tipo
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {typeLabels[item.type]}
                </dd>
              </div>

              {item.date && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                    Fecha
                  </dt>
                  <dd className="mt-1 text-sm text-foreground">
                    {formatDate(item.date)}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-foreground/55">
                  Archivos asociados
                </dt>
                <dd className="mt-1 text-sm text-foreground">
                  {item.media?.length ?? 0}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* Return link */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Link
          href="/collections"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary transition-colors hover:text-tertiary"
        >
          <ArrowLeft size={16} />
          Volver al repositorio
        </Link>
      </section>
    </main>
  );
}
