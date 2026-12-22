"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Share2,
  X,
} from "lucide-react";

import type { MediaAsset } from "@/types/media";

interface MediaViewerProps {
  media: MediaAsset[];
  initialIndex: number;
  onClose: () => void;
}

/**
 * Obtiene un nombre de archivo legible a partir de su URL.
 */
function getFileName(src: string): string {
  const fileName = src.split(/[?#]/)[0].split("/").pop() || "archivo";

  try {
    return decodeURIComponent(fileName);
  } catch {
    return fileName;
  }
}

/**
 * Devuelve un título para cada recurso multimedia.
 */
function getAssetTitle(asset: MediaAsset): string {
  if (asset.caption) return asset.caption;

  if (asset.type === "document") {
    return asset.fileName || getFileName(asset.src);
  }

  const labels: Record<MediaAsset["type"], string> = {
    image: "Fotografía",
    video: "Video",
    audio: "Registro de audio",
    document: "Documento",
  };

  return labels[asset.type];
}

/**
 * Comprueba si un documento es un PDF.
 */
function isPdfDocument(
  asset: Extract<MediaAsset, { type: "document" }>,
): boolean {
  const fileName = asset.fileName || getFileName(asset.src);

  return fileName.toLowerCase().endsWith(".pdf");
}

export default function MediaViewer({
  media,
  initialIndex,
  onClose,
}: MediaViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [activeIndex, setActiveIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), Math.max(media.length - 1, 0)),
  );

  const [shareMessage, setShareMessage] = useState("");

  // Open the native dialog and prevent background scrolling.
  useEffect(() => {
    if (media.length === 0) return;

    const dialog = dialogRef.current;

    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow = previousOverflow;
    };
  }, [media.length]);

  if (media.length === 0) return null;

  const activeAsset = media[activeIndex] ?? media[0];

  if (!activeAsset) return null;

  const assetTitle = getAssetTitle(activeAsset);

  const downloadName =
    activeAsset.type === "document" && activeAsset.fileName
      ? activeAsset.fileName
      : getFileName(activeAsset.src);

  const canNavigate = media.length > 1;

  function showPrevious() {
    setActiveIndex((current) => (current - 1 + media.length) % media.length);
    setShareMessage("");
  }

  function showNext() {
    setActiveIndex((current) => (current + 1) % media.length);
    setShareMessage("");
  }

  /**
   * Shares the resource URL using Web Share API.
   * Falls back to copying the URL to the clipboard.
   */
  async function handleShare() {
    const url = new URL(activeAsset.src, window.location.href).toString();

    try {
      if (navigator.share) {
        await navigator.share({
          title: assetTitle,
          text: activeAsset.description || assetTitle,
          url,
        });

        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareMessage("Enlace copiado al portapapeles.");
        return;
      }

      setShareMessage("Este navegador no permite compartir el enlace.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }

      try {
        await navigator.clipboard.writeText(url);
        setShareMessage("Enlace copiado al portapapeles.");
      } catch {
        setShareMessage("No se pudo compartir el recurso.");
      }
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="media-viewer-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;

        // Preserve the native keyboard controls of media elements.
        if (target.closest("video, audio, iframe, input, textarea, select")) {
          return;
        }

        if (!canNavigate) return;

        if (event.key === "ArrowLeft") {
          event.preventDefault();
          showPrevious();
        }

        if (event.key === "ArrowRight") {
          event.preventDefault();
          showNext();
        }
      }}
      className="fixed inset-0 m-0 flex h-dvh w-screen max-h-none max-w-none 
      flex-col overflow-hidden border-0 bg-black/95 p-0 text-white"
    >
      <div className="flex h-full min-h-0 w-full flex-col">
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between gap-4 px-4 py-4 sm:px-8">
          <div className="min-w-0">
            <h2
              id="media-viewer-title"
              className="truncate text-base font-semibold sm:text-lg"
            >
              {assetTitle}
            </h2>

            {activeAsset.description && (
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/65">
                {activeAsset.description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor multimedia"
            autoFocus
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X size={22} />
          </button>
        </header>

        {/* Media content */}
        <div
          className="relative flex min-h-0 flex-1 items-center justify-center px-4 py-4 sm:px-16"
          onClick={(event) => {
            const target = event.target;

            if (!(target instanceof Element)) return;

            // Do not close when interacting with media controls or content.
            if (
              target.closest(
                "button, a, video, audio, iframe, [data-viewer-content]",
              )
            ) {
              return;
            }

            // Check whether a click on an image falls outside its visible area.
            if (target instanceof HTMLImageElement) {
              const { naturalWidth, naturalHeight } = target;

              if (!naturalWidth || !naturalHeight) return;

              const rect = target.getBoundingClientRect();
              const scale = Math.min(
                rect.width / naturalWidth,
                rect.height / naturalHeight,
              );

              const renderedWidth = naturalWidth * scale;
              const renderedHeight = naturalHeight * scale;

              const offsetX = (rect.width - renderedWidth) / 2;
              const offsetY = (rect.height - renderedHeight) / 2;

              const clickX = event.clientX - rect.left;
              const clickY = event.clientY - rect.top;

              const insideImage =
                clickX >= offsetX &&
                clickX <= offsetX + renderedWidth &&
                clickY >= offsetY &&
                clickY <= offsetY + renderedHeight;

              if (insideImage) return;
            }

            onClose();
          }}
        >
          {/* Previous resource */}
          {canNavigate && (
            <button
              type="button"
              onClick={showPrevious}
              aria-label="Recurso anterior"
              className="absolute left-2 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/25 sm:left-4 sm:size-12"
            >
              <ChevronLeft size={26} />
            </button>
          )}

          <div className="flex h-full min-h-0 w-full max-w-6xl items-center justify-center">
            {/* Image */}
            {activeAsset.type === "image" && (
              <div className="relative h-full min-h-[180px] max-h-full w-full">
                <Image
                  src={activeAsset.src}
                  alt={activeAsset.alt || assetTitle}
                  fill
                  sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) calc(100vw - 8rem), 1152px"
                  className="object-contain"
                />
              </div>
            )}

            {/* Video */}
            {activeAsset.type === "video" && (
              <video
                key={activeAsset.id}
                controls
                playsInline
                preload="metadata"
                poster={activeAsset.poster}
                className="max-h-full max-w-full w-full bg-black object-contain"
              >
                <source src={activeAsset.src} />
                Tu navegador no admite la reproducción de videos.
              </video>
            )}

            {/* Audio */}
            {activeAsset.type === "audio" && (
              <div
                data-viewer-content
                className="w-full max-w-2xl rounded-xl border border-white/15 bg-white/5 p-6 sm:p-10"
              >
                <div className="mb-8 text-center">
                  <FileText
                    size={48}
                    strokeWidth={1.2}
                    className="mx-auto text-white/70"
                  />

                  <p className="mt-4 text-lg font-medium">{assetTitle}</p>
                </div>

                <audio
                  key={activeAsset.id}
                  controls
                  preload="metadata"
                  className="w-full"
                >
                  <source src={activeAsset.src} />
                  Tu navegador no admite la reproducción de audio.
                </audio>
              </div>
            )}

            {/* PDF document */}
            {activeAsset.type === "document" && isPdfDocument(activeAsset) && (
              <iframe
                key={activeAsset.id}
                src={activeAsset.src}
                title={assetTitle}
                className="h-full max-h-full w-full rounded-lg bg-white"
              />
            )}

            {/* Other document formats */}
            {activeAsset.type === "document" && !isPdfDocument(activeAsset) && (
              <div
                data-viewer-content
                className="w-full max-w-xl rounded-xl border border-white/15 bg-white/5 p-8 text-center"
              >
                <FileText
                  size={56}
                  strokeWidth={1.2}
                  className="mx-auto text-white/70"
                />

                <h3 className="mt-5 text-lg font-semibold">{assetTitle}</h3>

                <p className="mt-2 text-sm text-white/65">
                  Este formato no admite una vista previa integrada.
                </p>

                <a
                  href={activeAsset.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-2 rounded-md bg-secondary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-secondary/85"
                >
                  Abrir documento
                  <ExternalLink size={17} />
                </a>
              </div>
            )}
          </div>

          {/* Next resource */}
          {canNavigate && (
            <button
              type="button"
              onClick={showNext}
              aria-label="Recurso siguiente"
              className="absolute right-2 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/25 sm:right-4 sm:size-12"
            >
              <ChevronRight size={26} />
            </button>
          )}
        </div>

        {/* Footer and actions */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-white/10 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            {canNavigate && (
              <span className="text-sm tabular-nums text-white/65">
                {activeIndex + 1} / {media.length}
              </span>
            )}

            <span
              role="status"
              aria-live="polite"
              className="text-xs text-white/65"
            >
              {shareMessage}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={activeAsset.src}
              download={downloadName}
              className="inline-flex items-center gap-2 rounded-md bg-white/10 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Download size={17} />
              <span>Descargar</span>
            </a>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 rounded-md bg-secondary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-secondary/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Share2 size={17} />
              <span>Compartir</span>
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
