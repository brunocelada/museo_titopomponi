import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";

import SectionTitle from "@/components/ui/SectionTitle";
import CollectionGallery from "@/components/collections/CollectionGallery";

import { collections } from "@/data/collections";
import { collectionItems } from "@/data/collection-items";

import type { Collection } from "@/types/collection";
import type { CollectionItem } from "@/types/collection-item";
import type { MediaAsset } from "@/types/media";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

type CollectionImage = Extract<MediaAsset, { type: "image" }>;

function getPublishedCollection(slug: string): Collection | undefined {
  return collections.find(
    (collection) =>
      collection.slug === slug && collection.publicationStatus === "published",
  );
}

function getPublishedCollectionItems(collection: Collection): CollectionItem[] {
  const publishedItems = new Map(
    collectionItems
      .filter((item) => item.publicationStatus === "published")
      .map((item) => [item.id, item]),
  );

  return collection.itemIds.flatMap((id) => {
    const item = publishedItems.get(id);
    return item ? [item] : [];
  });
}

function getCollectionPreviewImage(
  collection: Collection,
  items: CollectionItem[],
): CollectionImage | undefined {
  const coverItem = items.find((item) => item.id === collection.coverItemId);

  const coverImage = coverItem?.media?.find(
    (asset): asset is CollectionImage => asset.type === "image",
  );

  if (coverImage) return coverImage;

  return items
    .flatMap((item) => item.media ?? [])
    .find((asset): asset is CollectionImage => asset.type === "image");
}

export function generateStaticParams() {
  return collections
    .filter((collection) => collection.publicationStatus === "published")
    .map((collection) => ({
      slug: collection.slug,
    }));
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = getPublishedCollection(slug);

  if (!collection) {
    notFound();
  }

  return {
    title: collection.title,
    description:
      collection.description ||
      `Explorá los elementos históricos de ${collection.title} en el Museo Tito Pomponi.`,
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const collection = getPublishedCollection(slug);

  if (!collection) {
    notFound();
  }

  const items = getPublishedCollectionItems(collection);
  const previewImage = getCollectionPreviewImage(collection, items);

  return (
    <main className="min-h-full">
      {/* Collection introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/collections"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a las colecciones
          </Link>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
            {/* Collection information */}
            <div className="space-y-5">
              {collection.code && (
                <span className="text-xs font-medium text-foreground/55">
                  Código: {collection.code}
                </span>
              )}

              <h1 className="text-3xl font-bold tracking-tight text-tertiary sm:text-4xl lg:text-5xl">
                {collection.title}
              </h1>

              {collection.description && (
                <p className="max-w-2xl text-base leading-relaxed text-foreground/75 sm:text-lg">
                  {collection.description}
                </p>
              )}

              <p className="text-sm text-foreground/60">
                {items.length}{" "}
                {items.length === 1
                  ? "elemento catalogado"
                  : "elementos catalogados"}
              </p>
            </div>

            {/* Collection cover */}
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-border bg-background">
              {previewImage ? (
                <Image
                  src={previewImage.src}
                  alt={previewImage.alt || collection.title}
                  fill
                  loading="eager"
                  fetchPriority="high"
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  className="object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-primary">
                  <ImageIcon size={48} strokeWidth={1.2} />
                  <span className="text-sm">
                    Imagen de la colección no disponible
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Collection items */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <SectionTitle
          eyebrow="Archivo y patrimonio"
          title="Elementos de la colección"
          description="Explorá los registros, objetos, fotografías, documentos y otros materiales que forman parte de esta colección."
        />

        <CollectionGallery items={items} />
      </section>

      {/* Return link */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:px-6 lg:px-8">
          <Link
            href="/collections"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-tertiary"
          >
            <ArrowLeft size={17} />
            Volver a todas las colecciones
          </Link>
        </div>
      </section>
    </main>
  );
}
