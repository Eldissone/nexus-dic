const { randomUUID } = require('node:crypto');

function mapProject(project) {
  if (!project) return null;
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    service: project.service,
    description: project.description,
    client: project.client,
    status: project.status,
    location: project.location,
    isFeatured: project.isFeatured,
    sortOrder: project.sortOrder,
    images: (project.images || []).map((image) => ({
      id: image.id,
      mediaId: image.mediaId,
      src: image.imageUrl,
      alt: image.altText,
      categoryKey: image.categoryKey,
      position: image.sortOrder
    }))
  };
}

const projectInclude = { images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } };
const projectOrder = [{ sortOrder: 'asc' }, { createdAt: 'asc' }];

class SiteRepository {
  constructor(prisma) { this.prisma = prisma; }

  async getPublicSite() {
    const [rows, projects] = await Promise.all([
      this.prisma.siteSection.findMany({ orderBy: { sectionKey: 'asc' } }),
      this.prisma.project.findMany({ orderBy: projectOrder, include: projectInclude })
    ]);
    return {
      sections: Object.fromEntries(rows.map((section) => [section.sectionKey, section.content])),
      projects: projects.map(mapProject)
    };
  }

  async getSections() {
    const rows = await this.prisma.siteSection.findMany({ orderBy: { sectionKey: 'asc' } });
    return Object.fromEntries(rows.map((section) => [
      section.sectionKey,
      { ...section.content, updatedAt: section.updatedAt }
    ]));
  }

  async updateSection(sectionKey, content) {
    const section = await this.prisma.siteSection.upsert({
      where: { sectionKey },
      create: { sectionKey, content },
      update: { content }
    });
    return { ...section.content, updatedAt: section.updatedAt };
  }

  async listProjects() {
    const projects = await this.prisma.project.findMany({ orderBy: projectOrder, include: projectInclude });
    return projects.map(mapProject);
  }

  async createProject(input) {
    const project = await this.prisma.project.create({
      data: { id: randomUUID(), ...input },
      include: projectInclude
    });
    return mapProject(project);
  }

  async updateProject(id, input) {
    const existing = await this.prisma.project.findUnique({ where: { id } });
    if (!existing) return null;
    const project = await this.prisma.project.update({ where: { id }, data: input, include: projectInclude });
    return mapProject(project);
  }

  async getProject(id) {
    return mapProject(await this.prisma.project.findUnique({ where: { id }, include: projectInclude }));
  }

  async deleteProject(id) {
    const result = await this.prisma.project.deleteMany({ where: { id } });
    return result.count > 0;
  }

  async addProjectImage(projectId, media, image) {
    const position = await this.prisma.projectImage.aggregate({
      where: { projectId },
      _max: { sortOrder: true }
    });
    const created = await this.prisma.projectImage.create({
      data: {
        id: randomUUID(),
        projectId,
        mediaId: media.id,
        imageUrl: media.publicUrl,
        altText: image.altText,
        categoryKey: image.categoryKey,
        sortOrder: (position._max.sortOrder ?? -1) + 1
      }
    });
    return mapProjectImage(created);
  }

  async updateProjectImage(projectId, imageId, image) {
    const result = await this.prisma.projectImage.updateMany({
      where: { id: imageId, projectId },
      data: { altText: image.altText, categoryKey: image.categoryKey, sortOrder: image.sortOrder }
    });
    if (!result.count) return null;
    return mapProjectImage(await this.prisma.projectImage.findUnique({ where: { id: imageId } }));
  }

  async deleteProjectImage(projectId, imageId) {
    const result = await this.prisma.projectImage.deleteMany({ where: { id: imageId, projectId } });
    return result.count > 0;
  }

  async createMedia(media) {
    const created = await this.prisma.mediaAsset.create({
      data: {
        id: randomUUID(),
        storageKey: media.storageKey,
        publicUrl: media.publicUrl,
        originalName: media.originalName,
        mimeType: 'image/webp',
        byteSize: media.byteSize
      }
    });
    return mapMedia(created);
  }

  async listMedia() {
    const [media, images, sections] = await Promise.all([
      this.prisma.mediaAsset.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.projectImage.findMany({ select: { mediaId: true } }),
      this.prisma.siteSection.findMany({ select: { content: true } })
    ]);
    const referencedIds = new Set(images.map((image) => image.mediaId).filter(Boolean));
    return media.map((asset) => ({
      ...mapMedia(asset),
      isReferenced: referencedIds.has(asset.id)
        || sections.some((section) => JSON.stringify(section.content).includes(asset.publicUrl))
    }));
  }

  async getMedia(id) {
    const media = await this.prisma.mediaAsset.findUnique({ where: { id } });
    return media ? { id: media.id, storageKey: media.storageKey, url: media.publicUrl } : null;
  }

  async deleteMediaIfUnused(id) {
    return this.prisma.$transaction(async (transaction) => {
      const media = await transaction.mediaAsset.findUnique({ where: { id } });
      if (!media) return { found: false };

      const [imageCount, sections] = await Promise.all([
        transaction.projectImage.count({ where: { mediaId: id } }),
        transaction.siteSection.findMany({ select: { content: true } })
      ]);
      const referenced = imageCount > 0
        || sections.some((section) => JSON.stringify(section.content).includes(media.publicUrl));
      if (referenced) return { found: true, referenced: true };

      await transaction.mediaAsset.delete({ where: { id } });
      return {
        found: true,
        referenced: false,
        media: { id: media.id, storageKey: media.storageKey, url: media.publicUrl }
      };
    });
  }
}

function mapProjectImage(image) {
  return {
    id: image.id,
    mediaId: image.mediaId,
    src: image.imageUrl,
    alt: image.altText,
    categoryKey: image.categoryKey,
    position: image.sortOrder
  };
}

function mapMedia(media) {
  return {
    id: media.id,
    storageKey: media.storageKey,
    url: media.publicUrl,
    originalName: media.originalName,
    mimeType: media.mimeType,
    byteSize: media.byteSize,
    createdAt: media.createdAt
  };
}

module.exports = { SiteRepository };
