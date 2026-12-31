CREATE TABLE "admin_sessions" (
    "token_hash" TEXT NOT NULL,
    "csrf_token" TEXT NOT NULL,
    "admin_email" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("token_hash")
);

CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "public_url" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "service" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "client" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Em curso',
    "location" TEXT NOT NULL DEFAULT '',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_images" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "media_id" UUID,
    "image_url" TEXT NOT NULL,
    "alt_text" TEXT NOT NULL DEFAULT '',
    "category_key" TEXT NOT NULL DEFAULT 'construcao',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "project_images_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "site_sections" (
    "section_key" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "site_sections_pkey" PRIMARY KEY ("section_key")
);

CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");
CREATE UNIQUE INDEX "media_assets_public_url_key" ON "media_assets"("public_url");
CREATE UNIQUE INDEX "projects_slug_key" ON "projects"("slug");
CREATE INDEX "admin_sessions_expiry_idx" ON "admin_sessions"("expires_at");
CREATE INDEX "projects_order_idx" ON "projects"("sort_order", "created_at");
CREATE INDEX "project_images_project_order_idx" ON "project_images"("project_id", "sort_order", "created_at");

ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_byte_size_check" CHECK ("byte_size" > 0);
ALTER TABLE "projects" ADD CONSTRAINT "projects_status_check" CHECK ("status" IN ('Entregue', 'Em curso', 'Em desenvolvimento'));
ALTER TABLE "project_images" ADD CONSTRAINT "project_images_category_key_check" CHECK ("category_key" IN ('construcao', 'interiores', 'lighting', '3d'));
ALTER TABLE "site_sections" ADD CONSTRAINT "site_sections_section_key_check" CHECK ("section_key" IN ('main_hero', 'construction_hero'));

ALTER TABLE "project_images" ADD CONSTRAINT "project_images_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_images" ADD CONSTRAINT "project_images_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
