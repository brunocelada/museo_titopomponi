import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";

import type { Collection } from "@/types/collection";
import type { CollectionItem } from "@/types/collection-item";
import type { MediaAsset } from "@/types/media";

type CollectionImage = Extract<MediaAsset, { type: "image" }>;

interface CollectionCardProps {
  collection: Collection;
  items: CollectionItem[];
  isPriority?: boolean;
}

function getCollectionImages(
  collection: Collection,
  items: CollectionItem[],
): CollectionImage[] {
  const orderedItems = [
    ...items.filter((item) => item.id === collection.coverItemId),
    ...items.filter((item) => item.id !== collection.coverItemId),
  ];

  const images = orderedItems.flatMap((item) =>
    (item.media ?? []).filter(
      (asset): asset is CollectionImage => asset.type === "image",
    ),
  );

  return Array.from(
    new Map(images.map((image) => [image.src, image])).values(),
  ).slice(0, 3);
}

export default function CollectionCard({
  collection,
  items,
  isPriority = false,
}: CollectionCardProps) {
  const images = getCollectionImages(collection, items);

  const coverImage = images[0];
  const middleImage = images[1] ?? coverImage;
  const backImage = images[2] ?? middleImage;

  const imageSizes =
    "(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) calc(50vw - 2rem), 400px";

  return (
    <Link
      href={`/collections/${collection.slug}`}
      className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-4"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background transition-shadow duration-300 group-hover:shadow-lg">
        {/* Stacked collection images */}
        <div className="relative aspect-[16/10] overflow-hidden bg-surface">
          {/* Back image */}
          {backImage && (
            <div className="absolute bottom-2 left-7 right-2 top-7 z-0 overflow-hidden rounded-xl border border-foreground/70 bg-background p-1 shadow-sm">
              <div className="relative h-full w-full overflow-hidden rounded-md">
                <Image
                  src={backImage.src}
                  alt=""
                  fill
                  loading={isPriority ? "eager" : "lazy"}
                  sizes={imageSizes}
                  className="object-cover"
                />
              </div>
            </div>
          )}

          {/* Middle image */}
          {middleImage && (
            <div className="absolute bottom-4 left-5 right-4 top-5 z-[1] overflow-hidden rounded-xl border border-foreground/75 bg-background p-1 shadow-md">
              <div className="relative h-full w-full overflow-hidden rounded-md">
                <Image
                  src={middleImage.src}
                  alt=""
                  fill
                  loading={isPriority ? "eager" : "lazy"}
                  sizes={imageSizes}
                  className="object-cover"
                />
              </div>
            </div>
          )}

          {/* Main cover */}
          {coverImage ? (
            <div className="absolute bottom-6 left-3 right-6 top-3 z-10 overflow-hidden rounded-xl border border-foreground/80 bg-background p-1 shadow-lg">
              <div className="relative h-full w-full overflow-hidden rounded-md">
                <Image
                  src={coverImage.src}
                  alt={coverImage.alt || collection.title}
                  fill
                  loading={isPriority ? "eager" : "lazy"}
                  fetchPriority={isPriority ? "high" : "auto"}
                  sizes={imageSizes}
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-primary">
              <ImageIcon size={44} strokeWidth={1.2} />
              <span className="text-sm">Imagen no disponible</span>
            </div>
          )}
        </div>

        {/* Collection information */}
        <div className="flex flex-1 flex-col gap-4 p-5">
          {collection.code && (
            <span className="text-xs font-medium text-foreground/55">
              Código: {collection.code}
            </span>
          )}

          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-tertiary transition-colors group-hover:text-secondary">
              {collection.title}
            </h3>

            {collection.description && (
              <p className="line-clamp-3 text-sm leading-relaxed text-foreground/75">
                {collection.description}
              </p>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-xs text-foreground/60">
              {items.length} {items.length === 1 ? "elemento" : "elementos"}
            </span>

            <span className="inline-flex items-center gap-2 text-sm font-semibold text-secondary">
              Explorar colección
              <ArrowUpRight
                size={16}
                className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
              />
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
