import type { Metadata } from "next";

import SectionTitle from "@/components/ui/SectionTitle";
import CollectionGallery from "@/components/collections/CollectionGallery";
import { collectionItems } from "@/data/collection-items";

export const metadata: Metadata = {
  title: "Colecciones",
  description:
    "Explorá el archivo histórico del Museo Tito Pomponi: fotografías, documentos, objetos y registros de nuestro patrimonio.",
};

export default function CollectionsPage() {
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
        <CollectionGallery items={collectionItems} />
      </section>
    </main>
  );
}
