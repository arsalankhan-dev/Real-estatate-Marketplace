import Image from "next/image";
import type { PublicPropertyImage as PublicImage } from "@/modules/properties/public-catalog";

type PropertyImagesProps = Readonly<{
  images: readonly PublicImage[];
  altFallback: string;
  mode: "card" | "gallery";
}>;

export function PropertyImages({
  images,
  altFallback,
  mode,
}: PropertyImagesProps) {
  const eligibleImages = images.filter((image) => !image.isSynthetic);

  if (eligibleImages.length === 0) {
    return (
      <div
        aria-label="No rights-cleared property photography is available"
        className={`flex items-center justify-center border-b border-border bg-surface-subtle px-5 text-center text-sm text-muted ${
          mode === "gallery" ? "aspect-[16/10]" : "aspect-[4/3]"
        }`}
        role="img"
      >
        No approved property photography is available.
      </div>
    );
  }

  return (
    <div
      className={
        mode === "gallery"
          ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
          : "grid grid-cols-1"
      }
    >
      {eligibleImages.map((image, index) => {
        const alt = image.altText.trim() || altFallback;
        const isFeatured = mode === "gallery" && index === 0;

        return (
          <div
            className={`relative overflow-hidden rounded-xl bg-surface-subtle ${
              mode === "gallery"
                ? isFeatured
                  ? "aspect-[16/10] sm:col-span-2"
                  : "aspect-[4/3]"
                : "aspect-[4/3]"
            }`}
            key={image.publicId}
          >
            <Image
              alt={alt}
              className="object-cover"
              fill
              priority={isFeatured}
              sizes={
                mode === "gallery"
                  ? isFeatured
                    ? "(min-width: 640px) 100vw, 100vw"
                    : "(min-width: 640px) 50vw, 100vw"
                  : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              }
              src={image.url}
            />
          </div>
        );
      })}
    </div>
  );
}
