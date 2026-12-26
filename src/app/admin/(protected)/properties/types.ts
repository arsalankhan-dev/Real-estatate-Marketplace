export type Property = Readonly<{
  publicId: string;
  title: string | null;
  purpose: string | null;
  propertyType: string | null;
  cityKey: string | null;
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
