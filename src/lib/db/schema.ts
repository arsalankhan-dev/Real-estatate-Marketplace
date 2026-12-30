import { sql } from "drizzle-orm";
import {
  LOCAL_CONTENT_FAMILIES,
  LOCAL_CONTENT_RELATION_TYPES,
} from "@/modules/local-content/contracts";
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const utcTimestamp = () => new Date().toISOString();

export const properties = sqliteTable(
  "properties",
  {
    propertyPk: integer("property_pk").primaryKey({ autoIncrement: true }),
    publicId: text("public_id").notNull(),
    title: text("title"),

    // Neutral candidate facts: no taxonomy, unit, scale, or requiredness is invented.
    purpose: text("purpose"),
    propertyType: text("property_type"),
    category: text("category"),
    cityKey: text("city_key"),
    areaKey: text("area_key"),
    demoAddress: text("demo_address"),
    pricePkr: integer("price_pkr"),
    areaSize: text("area_size"),
    areaUnit: text("area_unit"),
    areaSqFt: integer("area_sq_ft"),
    bedrooms: integer("bedrooms"),
    bathrooms: integer("bathrooms"),
    featuresJson: text("features_json"),
    isDemo: integer("is_demo").notNull().default(1),
    description: text("description"),

    // Relational links to agents, agencies, projects, and locations
    agentEntryPk: integer("agent_entry_pk").references(
      () => localContentEntries.entryPk,
      { onDelete: "set null" },
    ),
    agencyEntryPk: integer("agency_entry_pk").references(
      () => localContentEntries.entryPk,
      { onDelete: "set null" },
    ),
    projectEntryPk: integer("project_entry_pk").references(
      () => localContentEntries.entryPk,
      { onDelete: "set null" },
    ),
    locationEntryPk: integer("location_entry_pk").references(
      () => localContentEntries.entryPk,
      { onDelete: "set null" },
    ),

    // Unresolved semantics remain nullable or separately represented.
    availabilityState: text("availability_state"),

    // Approval and publication are separate. Approval vocabulary remains unresolved.
    approvalState: text("approval_state"),
    publicAuthorized: integer("public_authorized").notNull().default(0),
    publicationState: text("publication_state").notNull().default("draft"),
    publishedAt: text("published_at"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    updatedAt: text("updated_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("properties_public_id_uq").on(table.publicId),
    index("properties_deleted_at_idx").on(table.deletedAt),
    index("properties_city_purpose_type_idx").on(
      table.cityKey,
      table.purpose,
      table.propertyType,
    ),
    index("properties_price_pkr_idx").on(table.pricePkr),
    index("properties_agent_entry_idx").on(table.agentEntryPk),
    index("properties_agency_entry_idx").on(table.agencyEntryPk),
    index("properties_project_entry_idx").on(table.projectEntryPk),
    index("properties_location_entry_idx").on(table.locationEntryPk),
    check("properties_public_id_check", sql`length(trim("public_id")) > 0`),
    check("properties_title_check", sql`"title" IS NULL OR length(trim("title")) > 0`),
    check("properties_public_authorized_check", sql`"public_authorized" IN (0, 1)`),
    check(
      "properties_publication_check",
      sql`"publication_state" IN ('draft', 'unpublished', 'published')`,
    ),
    check(
      "properties_published_gate_check",
      sql`
        "publication_state" <> 'published'
        OR (
          "approval_state" = 'approved'
          AND "public_authorized" = 1
          AND "published_at" IS NOT NULL
        )
      `,
    ),
  ],
);

export const mediaObjects = sqliteTable(
  "media_objects",
  {
    mediaPk: integer("media_pk").primaryKey({ autoIncrement: true }),
    publicId: text("public_id").notNull(),
    ownerPropertyPk: integer("owner_property_pk")
      .notNull()
      .references(() => properties.propertyPk, { onDelete: "restrict" }),

    // Opaque, provider-neutral reference. Never a public URL or signed URL.
    storageObjectRef: text("storage_object_ref").notNull(),

    uploadState: text("upload_state").notNull().default("pending"),
    accessState: text("access_state").notNull().default("private"),
    rightsState: text("rights_state").notNull().default("pending"),
    cleanupState: text("cleanup_state").notNull().default("not_required"),

    byteSize: integer("byte_size"),
    mimeType: text("mime_type"),
    widthPx: integer("width_px"),
    heightPx: integer("height_px"),
    contentSha256: text("content_sha256"),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    updatedAt: text("updated_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("media_objects_public_id_uq").on(table.publicId),
    uniqueIndex("media_objects_storage_ref_uq").on(table.storageObjectRef),
    uniqueIndex("media_objects_pk_owner_uq").on(table.mediaPk, table.ownerPropertyPk),
    index("media_objects_owner_property_idx").on(table.ownerPropertyPk),
    index("media_objects_cleanup_state_idx").on(table.cleanupState),
    check("media_public_id_check", sql`length(trim("public_id")) > 0`),
    check(
      "media_storage_ref_check",
      sql`length(trim("storage_object_ref")) > 0`,
    ),
    check("media_byte_size_check", sql`"byte_size" IS NULL OR "byte_size" >= 0`),
    check("media_width_check", sql`"width_px" IS NULL OR "width_px" > 0`),
    check("media_height_check", sql`"height_px" IS NULL OR "height_px" > 0`),
    check(
      "media_dimensions_pair_check",
      sql`("width_px" IS NULL) = ("height_px" IS NULL)`,
    ),
    check(
      "media_public_eligible_check",
      sql`
        "access_state" <> 'public_eligible'
        OR ("upload_state" = 'available' AND "rights_state" = 'cleared')
      `,
    ),
    check(
      "media_cleanup_state_check",
      sql`"cleanup_state" IN ('not_required', 'pending', 'complete')`,
    ),
  ],
);

export const propertyImages = sqliteTable(
  "property_images",
  {
    propertyImagePk: integer("property_image_pk").primaryKey({ autoIncrement: true }),
    propertyPk: integer("property_pk")
      .notNull()
      .references(() => properties.propertyPk, { onDelete: "restrict" }),
    mediaPk: integer("media_pk").notNull(),
    imageSlotId: text("image_slot_id").notNull(),
    versionNo: integer("version_no").notNull(),
    associationState: text("association_state").notNull().default("active"),
    isCurrent: integer("is_current").notNull().default(1),
    altText: text("alt_text"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    updatedAt: text("updated_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("property_images_slot_version_uq").on(
      table.propertyPk,
      table.imageSlotId,
      table.versionNo,
    ),
    uniqueIndex("property_images_one_current_uq")
      .on(table.propertyPk, table.imageSlotId)
      .where(
        sql`"is_current" = 1 AND "association_state" = 'active'`,
      ),
    index("property_images_public_order_idx").on(
      table.propertyPk,
      table.associationState,
      table.isCurrent,
      table.sortOrder,
      table.propertyImagePk,
    ),
    foreignKey({
      columns: [table.mediaPk, table.propertyPk],
      foreignColumns: [mediaObjects.mediaPk, mediaObjects.ownerPropertyPk],
      name: "property_images_media_owner_fk",
    }).onDelete("restrict"),
    check("property_images_slot_check", sql`length(trim("image_slot_id")) > 0`),
    check("property_images_version_check", sql`"version_no" > 0`),
    check("property_images_current_check", sql`"is_current" IN (0, 1)`),
    check("property_images_sort_check", sql`"sort_order" >= 0`),
    check(
      "property_images_active_pair_check",
      sql`
        ("association_state" = 'active' AND "is_current" = 1)
        OR ("association_state" IN ('superseded', 'removed') AND "is_current" = 0)
      `,
    ),
  ],
);

export const adminSessions = sqliteTable(
  "admin_sessions",
  {
    // The unique digest is the session's stable opaque identifier; the raw cookie token is never stored.
    tokenHash: text("token_digest").notNull(),
    credentialFingerprint: text("credential_fingerprint")
      .notNull()
      .default("0".repeat(64)),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [
    uniqueIndex("admin_sessions_token_digest_uq").on(table.tokenHash),
    index("admin_sessions_expires_at_idx").on(table.expiresAt),
    check(
      "admin_sessions_token_digest_check",
      sql`length("token_digest") = 64 AND "token_digest" NOT GLOB '*[^0-9a-f]*'`,
    ),
    check(
      "admin_sessions_credential_fingerprint_check",
      sql`length("credential_fingerprint") = 64 AND "credential_fingerprint" NOT GLOB '*[^0-9a-f]*'`,
    ),
    check(
      "admin_sessions_expiry_check",
      sql`"expires_at" > "created_at"`,
    ),
  ],
);

export const adminLoginRateLimits = sqliteTable(
  "admin_login_rate_limits",
  {
    bucketHash: text("bucket_hash").primaryKey(),
    windowStartedAt: text("window_started_at").notNull(),
    attemptCount: integer("attempt_count").notNull(),
  },
  (table) => [
    index("admin_login_rate_limits_window_idx").on(table.windowStartedAt),
    check(
      "admin_login_rate_limits_bucket_hash_check",
      sql`length("bucket_hash") = 64 AND "bucket_hash" NOT GLOB '*[^0-9a-f]*'`,
    ),
    check(
      "admin_login_rate_limits_attempt_count_check",
      sql`"attempt_count" > 0`,
    ),
    check(
      "admin_login_rate_limits_utc_timestamp_check",
      sql`
        strftime('%Y-%m-%dT%H:%M:%fZ', "window_started_at") IS NOT NULL
        AND strftime('%Y-%m-%dT%H:%M:%fZ', "window_started_at") = "window_started_at"
      `,
    ),
  ],
);

export const adminAuditEvents = sqliteTable(
  "admin_audit_events",
  {
    auditEventPk: integer("audit_event_pk").primaryKey({ autoIncrement: true }),
    actorId: text("actor_id").notNull().default("local-admin"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    // Stable public IDs keep audit history useful without coupling retention to entity deletion.
    targetId: text("target_id").notNull(),
    outcome: text("outcome").notNull().default("success"),
    occurredAt: text("occurred_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    index("admin_audit_events_occurred_at_idx").on(
      table.occurredAt,
      table.auditEventPk,
    ),
    index("admin_audit_events_target_idx").on(
      table.targetType,
      table.targetId,
      table.occurredAt,
    ),
    check(
      "admin_audit_events_actor_check",
      sql`"actor_id" = 'local-admin'`,
    ),
    check(
      "admin_audit_events_action_check",
      sql`
        "action" IN (
          'property.create',
          'property.update',
          'property.availability.update',
          'property.publish',
          'property.unpublish',
          'property.archive',
          'property.restore',
          'media.upload',
          'media.replace',
          'media.remove',
          'media.cleanup.retry',
          'admin.login',
          'admin.logout',
          'admin.session.invalidated'
        )
      `,
    ),
    check(
      "admin_audit_events_target_type_check",
      sql`"target_type" IN ('property', 'media', 'admin')`,
    ),
    check(
      "admin_audit_events_target_id_check",
      sql`length(trim("target_id")) > 0`,
    ),
    check(
      "admin_audit_events_outcome_check",
      sql`"outcome" IN ('success', 'failure', 'denied')`,
    ),
    check(
      "admin_audit_events_event_shape_check",
      sql`
        (
          "action" IN (
            'property.create',
            'property.update',
            'property.availability.update',
            'property.publish',
            'property.unpublish',
            'property.archive',
            'property.restore'
          )
          AND "target_type" = 'property'
          AND "outcome" = 'success'
        )
        OR (
          "action" IN (
            'media.upload',
            'media.replace',
            'media.remove',
            'media.cleanup.retry'
          )
          AND "target_type" = 'media'
          AND "outcome" = 'success'
        )
        OR (
          "action" = 'admin.login'
          AND "target_type" = 'admin'
          AND "outcome" IN ('success', 'failure', 'denied')
        )
        OR (
          "action" IN ('admin.logout', 'admin.session.invalidated')
          AND "target_type" = 'admin'
          AND "outcome" = 'success'
        )
      `,
    ),
    check(
      "admin_audit_events_utc_timestamp_check",
      sql`
        strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") IS NOT NULL
        AND strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") = "occurred_at"
      `,
    ),
  ],
);

export const LOCAL_CONTENT_PUBLICATION_STATES = [
  "draft",
  "published",
  "unpublished",
  "archived",
] as const;

export const LOCAL_CONTENT_VISIBILITY_STATES = ["private", "public"] as const;
export const LOCAL_CONTENT_PROVENANCE_STATES = [
  "synthetic",
  "owner_supplied",
] as const;

export const localContentEntries = sqliteTable(
  "local_content_entries",
  {
    entryPk: integer("entry_pk").primaryKey({ autoIncrement: true }),
    publicId: text("public_id").notNull(),
    family: text("family", { enum: LOCAL_CONTENT_FAMILIES }).notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull(),
    metadataJson: text("metadata_json"),
    syntheticData: integer("synthetic_data").notNull().default(1),
    provenance: text("provenance", {
      enum: LOCAL_CONTENT_PROVENANCE_STATES,
    })
      .notNull()
      .default("synthetic"),
    publicationState: text("publication_state", {
      enum: LOCAL_CONTENT_PUBLICATION_STATES,
    })
      .notNull()
      .default("draft"),
    visibilityState: text("visibility_state", {
      enum: LOCAL_CONTENT_VISIBILITY_STATES,
    })
      .notNull()
      .default("private"),
    isIndexable: integer("is_indexable").notNull().default(0),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    updatedAt: text("updated_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("local_content_entries_public_id_uq").on(table.publicId),
    uniqueIndex("local_content_entries_family_slug_uq").on(
      table.family,
      table.slug,
    ),
    index("local_content_entries_public_listing_idx").on(
      table.family,
      table.publicationState,
      table.visibilityState,
      table.slug,
    ),
    check(
      "local_content_entries_public_id_check",
      sql`length(trim("public_id")) > 0`,
    ),
    check(
      "local_content_entries_family_check",
      sql`"family" IN (${sql.raw(LOCAL_CONTENT_FAMILIES.map((family) => `'${family}'`).join(", "))})`,
    ),
    check(
      "local_content_entries_slug_check",
      sql`length(trim("slug")) > 0 AND "slug" = lower("slug") AND instr("slug", ' ') = 0 AND instr("slug", '/') = 0 AND instr("slug", '\\') = 0 AND instr("slug", '?') = 0 AND instr("slug", '#') = 0 AND instr("slug", '%') = 0`,
    ),
    check(
      "local_content_entries_title_check",
      sql`length(trim("title")) > 0`,
    ),
    check(
      "local_content_entries_summary_check",
      sql`length(trim("summary")) > 0`,
    ),
    check(
      "local_content_entries_body_check",
      sql`length(trim("body")) > 0`,
    ),
    check(
      "local_content_entries_synthetic_check",
      sql`"synthetic_data" IN (0, 1)`,
    ),
    check(
      "local_content_entries_provenance_check",
      sql`"provenance" IN ('synthetic', 'owner_supplied')`,
    ),
    check(
      "local_content_entries_publication_check",
      sql`"publication_state" IN ('draft', 'published', 'unpublished', 'archived')`,
    ),
    check(
      "local_content_entries_visibility_check",
      sql`"visibility_state" IN ('private', 'public')`,
    ),
    check(
      "local_content_entries_indexable_check",
      sql`
        "is_indexable" IN (0, 1)
        AND (
          "is_indexable" = 0
          OR ("publication_state" = 'published' AND "visibility_state" = 'public')
        )
      `,
    ),
  ],
);

export const localContentEntryRelations = sqliteTable(
  "local_content_entry_relations",
  {
    relationPk: integer("relation_pk").primaryKey({ autoIncrement: true }),
    sourceEntryPk: integer("source_entry_pk")
      .notNull()
      .references(() => localContentEntries.entryPk, { onDelete: "cascade" }),
    targetEntryPk: integer("target_entry_pk")
      .notNull()
      .references(() => localContentEntries.entryPk, { onDelete: "cascade" }),
    relationType: text("relation_type", {
      enum: LOCAL_CONTENT_RELATION_TYPES,
    }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("local_content_entry_relations_edge_uq").on(
      table.sourceEntryPk,
      table.targetEntryPk,
      table.relationType,
    ),
    index("local_content_entry_relations_source_order_idx").on(
      table.sourceEntryPk,
      table.sortOrder,
      table.relationPk,
    ),
    index("local_content_entry_relations_target_idx").on(
      table.targetEntryPk,
      table.sourceEntryPk,
    ),
    check(
      "local_content_entry_relations_not_self_check",
      sql`"source_entry_pk" <> "target_entry_pk"`,
    ),
    check(
      "local_content_entry_relations_type_check",
      sql`"relation_type" IN ('related', 'parent', 'located_in', 'authored_by', 'associated_with')`,
    ),
    check(
      "local_content_entry_relations_sort_check",
      sql`"sort_order" >= 0`,
    ),
  ],
);

export const LOCAL_CONTENT_MEDIA_UPLOAD_STATES = [
  "pending",
  "available",
  "failed",
  "removed",
] as const;
export const LOCAL_CONTENT_MEDIA_RIGHTS_STATES = [
  "pending",
  "confirmed",
] as const;
export const LOCAL_CONTENT_MEDIA_ACCESS_STATES = [
  "private",
  "public_eligible",
] as const;
export const LOCAL_CONTENT_MEDIA_LIFECYCLE_STATES = [
  "active",
  "removed",
] as const;
export const LOCAL_CONTENT_MEDIA_CLEANUP_STATES = [
  "not_required",
  "pending",
  "in_progress",
  "complete",
  "failed",
] as const;

export const localContentMedia = sqliteTable(
  "local_content_media",
  {
    mediaPk: integer("media_pk").primaryKey({ autoIncrement: true }),
    publicId: text("public_id").notNull(),
    ownerEntryPk: integer("owner_entry_pk")
      .notNull()
      .references(() => localContentEntries.entryPk, { onDelete: "restrict" }),

      // Opaque, provider-neutral local storage object reference.
      // Server ingestion must decode/re-encode accepted JPEG/PNG/WebP bytes,
      // verify the 5 MiB limit and derive MIME, dimensions, byte size and SHA-256;
      // this column set stores server-verified results, not caller claims.
    storageObjectRef: text("storage_object_ref").notNull(),
    uploadState: text("upload_state", {
      enum: LOCAL_CONTENT_MEDIA_UPLOAD_STATES,
    })
      .notNull()
      .default("pending"),
    mimeType: text("mime_type"),
    widthPx: integer("width_px"),
    heightPx: integer("height_px"),
    byteSize: integer("byte_size"),
    contentSha256: text("content_sha256"),

    // Rights confirmation is captured separately for every media row/upload.
    rightsConfirmationState: text("rights_confirmation_state", {
      enum: LOCAL_CONTENT_MEDIA_RIGHTS_STATES,
    })
      .notNull()
      .default("pending"),
    rightsConfirmedAt: text("rights_confirmed_at"),

    accessState: text("access_state", {
      enum: LOCAL_CONTENT_MEDIA_ACCESS_STATES,
    })
      .notNull()
      .default("private"),
    // Eligibility requires owner-supplied, published/public content, not
    // search indexing. Actual media access remains private by default.
    publicPreviewEligible: integer("public_preview_eligible")
      .notNull()
      .default(0),
    lifecycleState: text("lifecycle_state", {
      enum: LOCAL_CONTENT_MEDIA_LIFECYCLE_STATES,
    })
      .notNull()
      .default("active"),
    cleanupState: text("cleanup_state", {
      enum: LOCAL_CONTENT_MEDIA_CLEANUP_STATES,
    })
      .notNull()
      .default("not_required"),
    removedAt: text("removed_at"),
    createdAt: text("created_at").notNull().$defaultFn(utcTimestamp),
    updatedAt: text("updated_at").notNull().$defaultFn(utcTimestamp),
  },
  (table) => [
    uniqueIndex("local_content_media_public_id_uq").on(table.publicId),
    uniqueIndex("local_content_media_storage_ref_uq").on(table.storageObjectRef),
    index("local_content_media_owner_entry_idx").on(table.ownerEntryPk),
    index("local_content_media_cleanup_state_idx").on(table.cleanupState),
    index("local_content_media_preview_idx").on(
      table.ownerEntryPk,
      table.publicPreviewEligible,
      table.lifecycleState,
      table.mediaPk,
    ),
    check(
      "local_content_media_public_id_check",
      sql`length(trim("public_id")) > 0`,
    ),
    check(
      "local_content_media_storage_ref_check",
      sql`length(trim("storage_object_ref")) > 0`,
    ),
    check(
      "local_content_media_upload_state_check",
      sql`"upload_state" IN ('pending', 'available', 'failed', 'removed')`,
    ),
    check(
      "local_content_media_mime_check",
      sql`"mime_type" IS NULL OR "mime_type" IN ('image/jpeg', 'image/png', 'image/webp')`,
    ),
    check(
      "local_content_media_byte_size_check",
      sql`"byte_size" IS NULL OR ("byte_size" > 0 AND "byte_size" <= 5242880)`,
    ),
    check(
      "local_content_media_width_check",
      sql`"width_px" IS NULL OR "width_px" > 0`,
    ),
    check(
      "local_content_media_height_check",
      sql`"height_px" IS NULL OR "height_px" > 0`,
    ),
    check(
      "local_content_media_dimensions_pair_check",
      sql`("width_px" IS NULL) = ("height_px" IS NULL)`,
    ),
    check(
      "local_content_media_checksum_check",
      sql`
        "content_sha256" IS NULL
        OR (
          length("content_sha256") = 64
          AND "content_sha256" NOT GLOB '*[^0-9a-f]*'
        )
      `,
    ),
    check(
      "local_content_media_rights_state_check",
      sql`"rights_confirmation_state" IN ('pending', 'confirmed')`,
    ),
    check(
      "local_content_media_rights_timestamp_pair_check",
      sql`
        ("rights_confirmation_state" = 'confirmed')
        = ("rights_confirmed_at" IS NOT NULL)
      `,
    ),
    check(
      "local_content_media_rights_timestamp_check",
      sql`
        "rights_confirmed_at" IS NULL
        OR (
          strftime('%Y-%m-%dT%H:%M:%fZ', "rights_confirmed_at") IS NOT NULL
          AND strftime('%Y-%m-%dT%H:%M:%fZ', "rights_confirmed_at") = "rights_confirmed_at"
        )
      `,
    ),
    check(
      "local_content_media_access_check",
      sql`"access_state" IN ('private', 'public_eligible')`,
    ),
    check(
      "local_content_media_preview_check",
      sql`"public_preview_eligible" IN (0, 1)`,
    ),
    check(
      "local_content_media_lifecycle_check",
      sql`"lifecycle_state" IN ('active', 'removed')`,
    ),
    check(
      "local_content_media_cleanup_state_check",
      sql`"cleanup_state" IN ('not_required', 'pending', 'in_progress', 'complete', 'failed')`,
    ),
    check(
      "local_content_media_removed_pair_check",
      sql`
        ("lifecycle_state" = 'removed')
        = ("removed_at" IS NOT NULL)
      `,
    ),
    check(
      "local_content_media_removed_timestamp_check",
      sql`
        "removed_at" IS NULL
        OR (
          strftime('%Y-%m-%dT%H:%M:%fZ', "removed_at") IS NOT NULL
          AND strftime('%Y-%m-%dT%H:%M:%fZ', "removed_at") = "removed_at"
        )
      `,
    ),
    check(
      "local_content_media_cleanup_lifecycle_check",
      sql`
        ("lifecycle_state" = 'active'
          AND "cleanup_state" IN ('not_required', 'complete', 'failed'))
        OR ("lifecycle_state" = 'removed'
          AND "cleanup_state" IN ('pending', 'in_progress', 'complete', 'failed'))
      `,
    ),
    check(
      "local_content_media_public_preview_gate_check",
      sql`
        "public_preview_eligible" = 0
        OR (
          "lifecycle_state" = 'active'
          AND "upload_state" = 'available'
          AND "rights_confirmation_state" = 'confirmed'
          AND "rights_confirmed_at" IS NOT NULL
          AND "access_state" = 'public_eligible'
          AND "mime_type" IS NOT NULL
          AND "width_px" IS NOT NULL
          AND "height_px" IS NOT NULL
          AND "byte_size" IS NOT NULL
          AND "content_sha256" IS NOT NULL
          AND "cleanup_state" IN ('not_required', 'complete')
        )
      `,
    ),
    check(
      "local_content_media_available_metadata_gate_check",
      sql`
        "upload_state" <> 'available'
        OR (
          "lifecycle_state" = 'active'
          AND "rights_confirmation_state" = 'confirmed'
          AND "rights_confirmed_at" IS NOT NULL
          AND "mime_type" IS NOT NULL
          AND "width_px" IS NOT NULL
          AND "height_px" IS NOT NULL
          AND "byte_size" IS NOT NULL
          AND "content_sha256" IS NOT NULL
          AND "cleanup_state" IN ('not_required', 'complete')
        )
      `,
    ),
    check(
      "local_content_media_public_access_gate_check",
      sql`
        "access_state" <> 'public_eligible'
        OR (
          "lifecycle_state" = 'active'
          AND "upload_state" = 'available'
          AND "rights_confirmation_state" = 'confirmed'
          AND "rights_confirmed_at" IS NOT NULL
          AND "mime_type" IS NOT NULL
          AND "width_px" IS NOT NULL
          AND "height_px" IS NOT NULL
          AND "byte_size" IS NOT NULL
          AND "content_sha256" IS NOT NULL
          AND "cleanup_state" IN ('not_required', 'complete')
        )
      `,
    ),
    check(
      "local_content_media_upload_removed_pair_check",
      sql`
        ("upload_state" = 'removed')
        = ("lifecycle_state" = 'removed')
      `,
    ),
    check(
      "local_content_media_removed_preview_clear_check",
      sql`
        "lifecycle_state" <> 'removed'
        OR (
          "public_preview_eligible" = 0
          AND "access_state" = 'private'
        )
      `,
    ),
  ],
);
