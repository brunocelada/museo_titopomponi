import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";

import type { CollectionItem } from "@/types/collection-item";
import type { MediaAsset } from "@/types/media";

interface CollectionItemCardProps {
  item: CollectionItem;
  isPriority?: boolean;
}

const typeLabels: Record<CollectionItem["type"], string> = {
  artwork: "Obra de arte",
  photograph: "Fotografía",
  video: "Video",
  document: "Documento",
  audio: "Audio",
  object: "Objeto histórico",
  other: "Otro",
};

export default function CollectionItemCard({
  item,
  isPriority = false,
}: CollectionItemCardProps) {
  const coverImage = item.media?.find(
    (asset): asset is Extract<MediaAsset, { type: "image" }> =>
      asset.type === "image",
  );

  return (
    <Link
      href={`/collections/items/${item.id}`}
      className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-4"
    >
      <article className="h-full overflow-hidden rounded-xl border border-border bg-background transition-shadow duration-300 group-hover:shadow-lg">
        {/* Cover image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-surface">
          {coverImage ? (
            <Image
              src={coverImage.src}
              alt={coverImage.alt}
              fill
              loading={isPriority ? "eager" : "lazy"}
              fetchPriority={isPriority ? "high" : "auto"}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-primary">
              <ImageIcon size={40} strokeWidth={1.2} />

              <span className="text-sm">Imagen no disponible</span>
            </div>
          )}

          {/* Content type */}
          <span className="absolute left-3 top-3 rounded-md bg-background/90 px-3 py-1 text-xs font-semibold text-tertiary backdrop-blur">
            {typeLabels[item.type]}
          </span>
        </div>

        {/* Card information */}
        <div className="flex h-full flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-foreground/60">
            <span>{item.category}</span>

            {item.date && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.date}</span>
              </>
            )}
          </div>

          <h3 className="text-xl font-semibold text-tertiary transition-colors group-hover:text-secondary">
            {item.title}
          </h3>

          <p className="line-clamp-3 text-sm leading-relaxed text-foreground/75">
            {item.description}
          </p>

          <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-secondary">
            Ver elemento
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
