"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const IMAGE_SRC = "/images/museum/building/museo.jpeg";

export default function MuseumBuildingImage() {
  const [isOpen, setIsOpen] = useState(false);

  // Cierra el visor con Escape y evita el scroll del fondo.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      {/* Horizontal preview */}
      <button
        type="button"
        aria-label="Ver fotografía completa del Museo Tito Pomponi"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="group relative block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-xl bg-neutral-900 text-left shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        {/* Building image */}
        <Image
          src={IMAGE_SRC}
          alt="Edificio del Museo Tito Pomponi"
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          quality={75}
          preload
          className="object-cover object-center transition-transform duration-500 ease-in-out group-hover:scale-[1.02] group-focus-visible:scale-[1.02]"
        />

        {/* Hover overlay */}
        <div className="absolute inset-0 flex items-end opacity-0 backdrop-blur-[0.5px] transition-opacity duration-300 ease-in-out group-hover:opacity-100 group-focus-visible:opacity-100">
          <span className="p-6 text-sm font-semibold tracking-wide text-tertiary bg-white/80 backdrop-blur-sm rounded-xl m-4">
            Ver fotografía completa
          </span>
        </div>
      </button>

      {/* Full-size vertical image */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fotografía del Museo Tito Pomponi"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            aria-label="Cerrar fotografía"
            onClick={() => setIsOpen(false)}
            className="absolute right-5 top-5 z-10 flex size-11 items-center justify-center rounded-full bg-white/10 text-2xl text-white transition-colors hover:bg-white/20"
          >
            ×
          </button>

          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-full max-w-full items-center justify-center"
          >
            <Image
              src={IMAGE_SRC}
              alt="Edificio del Museo Tito Pomponi"
              width={960}
              height={1280}
              quality={90}
              sizes="90vw"
              className="h-auto max-h-[90vh] w-auto max-w-[90vw] rounded-sm object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
