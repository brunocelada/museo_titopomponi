"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

import CollectionItemCard from "./CollectionItemCard";
import type {
  CollectionItem,
  CollectionItemType,
} from "@/types/collection-item";
import collectionItemTaxonomy from "@/config/collection-item-taxonomy.json";

interface CollectionGalleryProps {
  items: CollectionItem[];
}

function normalizeText(value: string | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

export default function CollectionGallery({ items }: CollectionGalleryProps) {
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<CollectionItemType | "all">(
    "all",
  );
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Available categories
  const categories = useMemo(() => {
    return [...new Set(items.map((item) => item.category))]
      .filter(Boolean)
      .sort((a, b) =>
        collectionItemTaxonomy.categories[a].localeCompare(
          collectionItemTaxonomy.categories[b],
          "es",
        ),
      );
  }, [items]);

  // Filter collection items
  const filteredItems = useMemo(() => {
    const normalizedSearch = normalizeText(search.trim());

    return items.filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        [
          item.title,
          item.description,
          item.code,
          item.category,
          collectionItemTaxonomy.categories[item.category],
        ].some((value) => normalizeText(value).includes(normalizedSearch));

      const matchesType = selectedType === "all" || item.type === selectedType;

      const matchesCategory =
        selectedCategory === "all" || item.category === selectedCategory;

      return matchesSearch && matchesType && matchesCategory;
    });
  }, [items, search, selectedType, selectedCategory]);

  const priorityItemId = filteredItems.find((item) =>
    item.media?.some((asset) => asset.type === "image"),
  )?.id;

  // Group filtered items by category
  const groupedItems = useMemo(() => {
    const groups = new Map<CollectionItem["category"], CollectionItem[]>();

    filteredItems.forEach((item) => {
      const category = item.category || "other";

      const existingItems = groups.get(category);

      if (existingItems) {
        existingItems.push(item);
      } else {
        groups.set(category, [item]);
      }
    });

    return Array.from(groups.entries())
      .map(([category, categoryItems]) => ({
        category,
        items: categoryItems,
      }))
      .sort((a, b) =>
        collectionItemTaxonomy.categories[a.category].localeCompare(
          collectionItemTaxonomy.categories[b.category],
          "es",
        ),
      );
  }, [filteredItems]);

  const hasActiveFilters =
    search.trim() !== "" ||
    selectedType !== "all" ||
    selectedCategory !== "all";

  const clearFilters = () => {
    setSearch("");
    setSelectedType("all");
    setSelectedCategory("all");
  };

  return (
    <section aria-label="Elementos de la colección" className="space-y-8">
      {/* Search and filters */}
      {items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Search */}
          <div className="md:col-span-1">
            <label
              htmlFor="collection-search"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Buscar elementos
            </label>

            <div className="relative">
              <Search
                size={18}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-primary"
              />

              <input
                id="collection-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por título, descripción..."
                className="w-full rounded-md border border-border bg-background py-3 pl-10 pr-4 text-sm outline-none transition-colors focus:border-secondary focus:ring-1 focus:ring-secondary"
              />
            </div>
          </div>

          {/* Type filter */}
          <div>
            <label
              htmlFor="collection-type"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Tipo de contenido
            </label>

            <select
              id="collection-type"
              value={selectedType}
              onChange={(e) =>
                setSelectedType(e.target.value as CollectionItemType | "all")
              }
              className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-secondary focus:ring-1 focus:ring-secondary"
            >
              <option value="all">Todos los tipos</option>

              {Object.entries(collectionItemTaxonomy.types).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>

          {/* Category filter */}
          <div>
            <label
              htmlFor="collection-category"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Categoría
            </label>

            <select
              id="collection-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-secondary focus:ring-1 focus:ring-secondary"
            >
              <option value="all">Todas las categorías</option>

              {categories.map((category) => (
                <option key={category} value={category}>
                  {collectionItemTaxonomy.categories[category]}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Results information */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className="text-sm text-foreground/65"
            role="status"
            aria-live="polite"
          >
            Mostrando {filteredItems.length} de {items.length} elementos
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-2 text-sm font-medium text-secondary transition-colors hover:text-tertiary"
            >
              <X size={16} />
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {/* Gallery */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface px-6 py-16 text-center">
          <h3 className="text-xl font-semibold text-tertiary">
            Colección en preparación
          </h3>

          <p className="mt-3 text-sm leading-relaxed text-foreground/70">
            Próximamente incorporaremos fotografías, documentos, objetos y otros
            registros del patrimonio histórico del museo.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface px-6 py-16 text-center">
          <h3 className="text-xl font-semibold text-tertiary">
            No encontramos resultados
          </h3>

          <p className="mt-3 text-sm text-foreground/70">
            Probá modificando los términos de búsqueda o los filtros
            seleccionados.
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 text-sm font-semibold text-secondary hover:text-tertiary"
          >
            Limpiar búsqueda y filtros
          </button>
        </div>
      ) : (
        <div className="space-y-12">
          {groupedItems.map(({ category, items: categoryItems }, index) => (
            <section
              key={category}
              aria-labelledby={`collection-category-${index}`}
              className="space-y-6"
            >
              {/* Category heading */}
              <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
                <h2
                  id={`collection-category-${index}`}
                  className="text-xl font-semibold text-tertiary sm:text-2xl"
                >
                  {collectionItemTaxonomy.categories[category]}
                </h2>

                <span className="shrink-0 text-xs text-foreground/55">
                  {categoryItems.length}{" "}
                  {categoryItems.length === 1 ? "elemento" : "elementos"}
                </span>
              </div>

              {/* Category items */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {categoryItems.map((item) => (
                  <CollectionItemCard
                    key={item.id}
                    item={item}
                    isPriority={item.id === priorityItemId}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
