"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { PublicPropertyImage } from "@/modules/properties/public-catalog";

type PropertyGalleryProps = Readonly<{
  images: readonly PublicPropertyImage[];
  altFallback: string;
}>;

export function PropertyGallery({
  images,
  altFallback,
}: PropertyGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const safeIndex = activeIndex < images.length ? activeIndex : 0;
  const activeImage = images[safeIndex];

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
      } else if (event.key === "ArrowLeft") {
        goPrev();
      } else if (event.key === "ArrowRight") {
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, goPrev, goNext]);

  if (images.length === 0 || !activeImage) {
    return (
      <div
        aria-label="No rights-cleared property photography is available"
        className="flex aspect-[16/10] items-center justify-center bg-surface-subtle px-5 text-center text-sm text-muted"
        role="img"
      >
        No approved property photography is available.
      </div>
    );
  }

  const activeAlt = activeImage.altText.trim() || altFallback;

  return (
    <div className="grid gap-3 p-3 sm:p-4">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface-subtle">
        <Image
          alt={activeAlt}
          className="object-cover"
          fill
          priority
          sizes="(min-width: 1024px) 65vw, 100vw"
          src={activeImage.url}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />

        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <p className="max-w-xl truncate rounded-md bg-black/45 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {activeAlt}
          </p>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-black/55 px-2.5 py-1 text-xs font-semibold text-white">
              {safeIndex + 1} / {images.length}
            </span>
            <button
              aria-label="Open fullscreen image viewer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-black/65 px-3 text-xs font-semibold text-white transition-colors hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-white"
              onClick={() => setIsFullscreen(true)}
              type="button"
            >
              Fullscreen
            </button>
          </div>
        </div>

        {images.length > 1 ? (
          <>
            <button
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
              onClick={goPrev}
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
              onClick={goNext}
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div
          aria-label="Gallery thumbnails"
          className="flex gap-2.5 overflow-x-auto pb-1"
          role="list"
        >
          {images.map((image, idx) => {
            const isSelected = idx === safeIndex;
            const thumbAlt = image.altText.trim() || `${altFallback} (${idx + 1})`;
            return (
              <button
                aria-current={isSelected ? "true" : undefined}
                aria-label={`View image ${idx + 1}: ${thumbAlt}`}
                className={`relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all sm:w-28 ${
                  isSelected
                    ? "border-accent ring-2 ring-accent/30"
                    : "border-transparent opacity-75 hover:opacity-100"
                }`}
                key={image.publicId}
                onClick={() => setActiveIndex(idx)}
                type="button"
              >
                <Image
                  alt={thumbAlt}
                  className="object-cover"
                  fill
                  sizes="120px"
                  src={image.url}
                />
              </button>
            );
          })}
        </div>
      ) : null}

      {isFullscreen ? (
        <div
          aria-label="Fullscreen property image viewer"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 p-4 text-white sm:p-6"
          role="dialog"
        >
          <div className="flex items-center justify-between gap-4">
            <p className="truncate text-sm font-medium text-white/90">
              {safeIndex + 1} of {images.length} · {activeAlt}
            </p>
            <button
              aria-label="Close fullscreen viewer"
              className="inline-flex min-h-10 items-center rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
              onClick={() => setIsFullscreen(false)}
              type="button"
            >
              Close (Esc)
            </button>
          </div>

          <div className="relative mx-auto my-4 h-[72vh] w-full max-w-6xl">
            <Image
              alt={activeAlt}
              className="object-contain"
              fill
              sizes="100vw"
              src={activeImage.url}
            />
            {images.length > 1 ? (
              <>
                <button
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-lg text-white hover:bg-white/30"
                  onClick={goPrev}
                  type="button"
                >
                  ←
                </button>
                <button
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-lg text-white hover:bg-white/30"
                  onClick={goNext}
                  type="button"
                >
                  →
                </button>
              </>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="mx-auto flex max-w-full gap-2 overflow-x-auto pb-1">
              {images.map((image, idx) => (
                <button
                  aria-label={`Select image ${idx + 1}`}
                  className={`relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                    idx === safeIndex
                      ? "border-white"
                      : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                  key={image.publicId}
                  onClick={() => setActiveIndex(idx)}
                  type="button"
                >
                  <Image
                    alt={image.altText || altFallback}
                    className="object-cover"
                    fill
                    sizes="80px"
                    src={image.url}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
