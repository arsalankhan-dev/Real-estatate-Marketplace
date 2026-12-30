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
  const eligibleImages = images;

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

  const displayImages = mode === "card" ? eligibleImages.slice(0, 1) : eligibleImages;

  return (
    <div
      className={
        mode === "gallery"
          ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
          : "relative grid grid-cols-1"
      }
    >
      {displayImages.map((image, index) => {
        const alt = image.altText.trim() || altFallback;
        const isFeatured = mode === "gallery" && index === 0;

        return (
          <div
            className={`relative overflow-hidden bg-surface-subtle ${
              mode === "gallery"
                ? isFeatured
                  ? "aspect-[16/10] rounded-xl sm:col-span-2"
                  : "aspect-[4/3] rounded-xl"
                : "aspect-[4/3]"
            }`}
            key={image.publicId}
          >
            <Image
              alt={alt}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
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
            {mode === "card" && eligibleImages.length > 1 ? (
              <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/65 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
                {eligibleImages.length} photos
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
