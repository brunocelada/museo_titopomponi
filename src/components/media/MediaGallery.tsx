"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Music2,
  Play,
  Video,
} from "lucide-react";

import type { MediaAsset } from "@/types/media";
import MediaViewer from "@/components/media/MediaViewer";

interface MediaGalleryProps {
  media: MediaAsset[];
  priorityImageCount?: number;
}

type IndexedMedia = {
  asset: MediaAsset;
  index: number;
};

function getFileName(src: string): string {
  const fileName = src.split(/[?#]/)[0].split("/").pop() ?? "Archivo";

  try {
    return decodeURIComponent(fileName);
  } catch {
    return fileName;
  }
}

export default function MediaGallery({
  media,
  priorityImageCount = 0,
}: MediaGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // Order resources according to their visual presentation.
  const orderedMedia: MediaAsset[] = [
    ...media.filter((asset) => asset.type === "image"),
    ...media.filter((asset) => asset.type === "video"),
    ...media.filter((asset) => asset.type === "audio"),
    ...media.filter((asset) => asset.type === "document"),
  ];

  const indexedMedia: IndexedMedia[] = orderedMedia.map((asset, index) => ({
    asset,
    index,
  }));

  const images = indexedMedia.filter(
    (
      item,
    ): item is {
      asset: Extract<MediaAsset, { type: "image" }>;
      index: number;
    } => item.asset.type === "image",
  );

  const videos = indexedMedia.filter(
    (
      item,
    ): item is {
      asset: Extract<MediaAsset, { type: "video" }>;
      index: number;
    } => item.asset.type === "video",
  );

  const audios = indexedMedia.filter(
    (
      item,
    ): item is {
      asset: Extract<MediaAsset, { type: "audio" }>;
      index: number;
    } => item.asset.type === "audio",
  );

  const documents = indexedMedia.filter(
    (
      item,
    ): item is {
      asset: Extract<MediaAsset, { type: "document" }>;
      index: number;
    } => item.asset.type === "document",
  );

  if (media.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
        <ImageIcon
          size={36}
          strokeWidth={1.3}
          className="mx-auto text-primary"
        />

        <p className="mt-4 font-medium text-tertiary">
          No hay registros multimedia disponibles.
        </p>

        <p className="mt-2 text-sm text-foreground/65">
          Los registros multimedia de esta publicación estarán disponibles
          próximamente.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-16">
        {/* Image gallery */}
        {images.length > 0 && (
          <section aria-labelledby="media-images-title">
            <div className="mb-6 flex items-center gap-3">
              <ImageIcon className="text-secondary" size={24} />

              <h2
                id="media-images-title"
                className="text-2xl font-semibold text-tertiary"
              >
                Imágenes
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {images.map(({ asset: image, index }, imageIndex) => (
                <figure
                  key={image.id}
                  className="overflow-hidden rounded-xl border border-border bg-background"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface">
                    <Image
                      src={image.src}
                      alt={image.alt}
                      fill
                      loading={
                        imageIndex < priorityImageCount ? "eager" : "lazy"
                      }
                      fetchPriority={
                        imageIndex < priorityImageCount ? "high" : "auto"
                      }
                      sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) calc(50vw - 2rem), 410px"
                      className="object-cover transition-transform duration-500"
                    />

                    <button
                      type="button"
                      onClick={() => setSelectedIndex(index)}
                      aria-label={`Ampliar fotografía: ${image.caption || image.alt}`}
                      className="group absolute inset-0 z-10 flex cursor-zoom-in items-center justify-center bg-black/0 transition-colors hover:bg-black/20 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"
                    >
                      <span className="rounded-full bg-black/50 px-4 py-2 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        Ampliar fotografía
                      </span>
                    </button>
                  </div>

                  {image.caption && (
                    <figcaption className="p-4 text-sm leading-relaxed text-foreground/70">
                      {image.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Videos */}
        {videos.length > 0 && (
          <section aria-labelledby="event-videos-title">
            <div className="mb-6 flex items-center gap-3">
              <Video className="text-secondary" size={24} />

              <h2
                id="event-videos-title"
                className="text-2xl font-semibold text-tertiary"
              >
                Videos
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {videos.map(({ asset: video, index }) => (
                <figure
                  key={video.id}
                  className="overflow-hidden rounded-xl border border-border bg-background"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-surface">
                    {video.poster ? (
                      <Image
                        src={video.poster}
                        alt=""
                        fill
                        sizes="(max-width: 768px) calc(100vw - 2rem), (max-width: 1280px) calc(50vw - 1.5rem), 600px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Video
                          size={48}
                          strokeWidth={1.2}
                          className="text-primary/60"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedIndex(index)}
                      aria-label={`Reproducir video: ${video.caption || "Video"}`}
                      className="group absolute inset-0 z-10 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"
                    >
                      <span className="flex size-14 items-center justify-center rounded-full bg-white/90 text-primary transition-transform group-hover:scale-110">
                        <Play size={24} fill="currentColor" />
                      </span>
                    </button>
                  </div>

                  {video.caption && (
                    <figcaption className="p-4 text-sm text-foreground/70">
                      {video.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Audio */}
        {audios.length > 0 && (
          <section aria-labelledby="event-audio-title">
            <div className="mb-6 flex items-center gap-3">
              <Music2 className="text-secondary" size={24} />

              <h2
                id="event-audio-title"
                className="text-2xl font-semibold text-tertiary"
              >
                Registros de audio
              </h2>
            </div>

            <div className="space-y-4">
              {audios.map(({ asset: audio, index }) => (
                <button
                  key={audio.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className="flex w-full items-center gap-4 rounded-xl border border-border bg-background p-5 text-left transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  <Music2 size={30} className="shrink-0 text-secondary" />

                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-tertiary">
                      {audio.caption || "Registro de audio"}
                    </p>

                    <p className="mt-1 text-xs text-foreground/60">
                      Escuchar audio
                    </p>
                  </div>

                  <Play size={20} className="shrink-0 text-secondary" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Documents */}
        {documents.length > 0 && (
          <section aria-labelledby="event-documents-title">
            <div className="mb-6 flex items-center gap-3">
              <FileText className="text-secondary" size={24} />

              <h2
                id="event-documents-title"
                className="text-2xl font-semibold text-tertiary"
              >
                Documentos
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {documents.map(({ asset: document, index }) => (
                <button
                  key={document.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className="flex items-center gap-4 rounded-xl border border-border bg-background p-5 text-left transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  <FileText size={28} className="shrink-0 text-secondary" />

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-tertiary">
                      {document.caption ||
                        document.fileName ||
                        getFileName(document.src)}
                    </p>

                    <p className="mt-1 text-xs text-foreground/60">
                      Ver documento
                    </p>
                  </div>

                  <ExternalLink size={18} className="shrink-0 text-secondary" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Media viewer */}
      {selectedIndex !== null && (
        <MediaViewer
          media={orderedMedia}
          initialIndex={selectedIndex}
          onClose={() => setSelectedIndex(null)}
        />
      )}
    </>
  );
}
