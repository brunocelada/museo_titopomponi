import type { Metadata } from "next";

import SectionTitle from "@/components/ui/SectionTitle";
import CollectionCard from "@/components/collections/CollectionCard";
import { collections } from "@/data/collections";
import { collectionItems } from "@/data/collection-items";
import type { CollectionItem } from "@/types/collection-item";

export const metadata: Metadata = {
  title: "Colecciones",
  description:
    "Explorá el archivo histórico del Museo Tito Pomponi: fotografías, documentos, objetos y registros de nuestro patrimonio.",
};

export default function CollectionsPage() {
  const publishedItems = collectionItems.filter(
    (item) => item.publicationStatus === "published",
  );

  const itemsById = new Map(publishedItems.map((item) => [item.id, item]));

  const publishedCollections = collections
    .filter((collection) => collection.publicationStatus === "published")
    .sort((a, b) => a.title.localeCompare(b.title, "es"));

  const collectionCards = publishedCollections.map((collection) => {
    const items = collection.itemIds
      .map((itemId) => itemsById.get(itemId))
      .filter((item): item is CollectionItem => item !== undefined);

    return { collection, items };
  });

  return (
    <main className="min-h-full">
      {/* Page introduction */}
      <section className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <SectionTitle
            eyebrow="Archivo y patrimonio"
            title="Nuestras colecciones"
            description="Un espacio para descubrir y preservar fotografías, documentos, objetos históricos y otros registros que forman parte de nuestra memoria colectiva."
          />
        </div>
      </section>

      {/* Collection gallery */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {collectionCards.length > 0 ? (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {collectionCards.map(({ collection, items }, index) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                items={items}
                isPriority={index === 0}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface px-6 py-16 text-center">
            <h3 className="text-xl font-semibold text-tertiary">
              Colecciones en preparación
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-foreground/70">
              Próximamente incorporaremos nuevas colecciones al archivo
              histórico del museo.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
