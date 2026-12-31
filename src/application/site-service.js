const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const { CATEGORIES, validateProject, validateProjectImage, validateSection } = require('../domain/content');

class SiteService {
  constructor(siteRepository, imageStorage) {
    this.siteRepository = siteRepository;
    this.imageStorage = imageStorage;
  }

  getPublicSite() { return this.siteRepository.getPublicSite(); }
  getSections() { return this.siteRepository.getSections(); }
  listProjects() { return this.siteRepository.listProjects(); }

  async saveSection(sectionKey, input) {
    return this.siteRepository.updateSection(sectionKey, validateSection(sectionKey, input));
  }

  createProject(input) { return this.siteRepository.createProject(validateProject(input)); }

  updateProject(id, input) { return this.siteRepository.updateProject(id, validateProject(input)); }

  deleteProject(id) { return this.siteRepository.deleteProject(id); }

  async processUpload(file) {
    if (!file?.buffer?.length) throw new Error('Seleccione um ficheiro de imagem.');
    let output;
    try {
      output = await sharp(file.buffer, { failOn: 'error', limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 2400, height: 1800, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 })
        .toBuffer();
    } catch {
      throw new Error('O ficheiro não contém uma imagem válida suportada.');
    }

    const storageKey = `${randomUUID()}.webp`;
    const publicUrl = await this.imageStorage.save(storageKey, output);
    try {
      return await this.siteRepository.createMedia({
        storageKey,
        publicUrl,
        originalName: String(file.originalname || 'imagem').slice(0, 200),
        byteSize: output.length
      });
    } catch (error) {
      await this.imageStorage.delete(storageKey).catch(() => {});
      throw error;
    }
  }

  async addProjectImage(projectId, file, input) {
    const project = await this.siteRepository.getProject(projectId);
    if (!project) return null;
    const media = await this.processUpload(file);
    try {
      const metadata = validateProjectImage({ ...input, altText: input.altText || file.originalname });
      return await this.siteRepository.addProjectImage(projectId, media, metadata);
    } catch (error) {
      const deletion = await this.siteRepository.deleteMediaIfUnused(media.id).catch(() => null);
      if (deletion?.media) await this.imageStorage.delete(deletion.media.storageKey).catch(() => {});
      throw error;
    }
  }

  async updateProjectImage(projectId, imageId, input) {
    const metadata = validateProjectImage(input);
    return this.siteRepository.updateProjectImage(projectId, imageId, metadata);
  }

  deleteProjectImage(projectId, imageId) { return this.siteRepository.deleteProjectImage(projectId, imageId); }

  async listMedia() {
    return (await this.siteRepository.listMedia()).map((media) => ({ ...media, byteSizeLabel: formatBytes(media.byteSize) }));
  }

  async deleteMedia(id) {
    const result = await this.siteRepository.deleteMediaIfUnused(id);
    if (result.media) await this.imageStorage.delete(result.media.storageKey);
    return result;
  }

  static categoryLabels() { return CATEGORIES; }
}

function formatBytes(value) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = { SiteService };
