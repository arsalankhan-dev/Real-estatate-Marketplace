export type Property = Readonly<{
  publicId: string;
  title: string | null;
  purpose: string | null;
  propertyType: string | null;
  category?: string | null;
  cityKey: string | null;
  areaKey?: string | null;
  demoAddress?: string | null;
  pricePkr?: number | null;
  areaSize?: string | null;
  areaUnit?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  isDemo?: number;
  description: string | null;
  availabilityState: string | null;
  publicationState: string;
  deletedAt: string | null;
  updatedAt: string;
}>;

export type PropertyImage = Readonly<{
  propertyImagePk: number;
  publicId: string;
  mimeType: string;
  byteSize: number | null;
  altText: string | null;
}>;
