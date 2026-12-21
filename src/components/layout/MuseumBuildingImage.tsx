"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const IMAGE_SRC = "/images/museum/building/museo.jpeg";

export default function MuseumBuildingImage() {
  const [isHovered, setIsHovered] = useState(false);
  const [highQualityLoaded, setHighQualityLoaded] = useState(false);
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

  function resetHover() {
    setIsHovered(false);
    setHighQualityLoaded(false);
  }

  return (
    <>
      {/* Horizontal preview */}
      <button
        type="button"
        aria-label="Ver fotografía completa del Museo Tito Pomponi"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={resetHover}
        onFocus={() => setIsHovered(true)}
        onBlur={resetHover}
        className="group relative block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-xl bg-neutral-900 text-left shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        {/* Standard quality */}
        <Image
          src={IMAGE_SRC}
          alt="Edificio del Museo Tito Pomponi"
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          quality={75}
          preload
          className={`object-cover object-center transition-all duration-500 ${
            isHovered && highQualityLoaded
              ? "scale-105 opacity-0"
              : "scale-100 opacity-100"
          }`}
        />

        {/* Higher quality version, loaded on hover */}
        {isHovered && (
          <Image
            src={IMAGE_SRC}
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            quality={90}
            onLoad={() => setHighQualityLoaded(true)}
            className={`object-cover object-center transition-all duration-500 ${
              highQualityLoaded
                ? "scale-105 opacity-100"
                : "scale-100 opacity-0"
            }`}
          />
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <span className="p-6 text-sm font-medium tracking-wide text-white">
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
