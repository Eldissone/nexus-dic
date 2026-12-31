const CATEGORIES = Object.freeze({
  construcao: 'Construção Civil',
  interiores: 'Design de Interiores',
  lighting: 'Lighting Design',
  '3d': 'Fotorrealismo 3D & V-Ray'
});

const SECTION_KEYS = Object.freeze(['main_hero', 'construction_hero']);
const PROJECT_STATUSES = Object.freeze(['Entregue', 'Em curso', 'Em desenvolvimento']);

const SECTION_LIMITS = Object.freeze({
  kicker: 120,
  title: 160,
  titleEmphasis: 160,
  subtitle: 600,
  imageAlt: 250,
  body: 1000,
  imageUrl: 2048,
  primaryText: 100,
  primaryHref: 2048,
  secondaryText: 100,
  secondaryHref: 2048
});

function textField(value, name, maxLength, { required = false } = {}) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (required && !normalized) throw new Error(`${name} é obrigatório.`);
  if (normalized.length > maxLength) throw new Error(`${name} excede ${maxLength} caracteres.`);
  return normalized;
}

function safePublicUrl(value, name = 'Imagem') {
  const url = textField(value, name, SECTION_LIMITS.imageUrl, { required: true });
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error(`${name} precisa ser um caminho local ou URL HTTPS.`); }
  if (parsed.protocol !== 'https:') throw new Error(`${name} precisa usar HTTPS.`);
  return parsed.toString();
}

function safeHref(value, name) {
  const href = textField(value, name, 2048);
  if (!href || href.startsWith('#') || (href.startsWith('/') && !href.startsWith('//'))) return href;
  if (/^(tel|mailto):[+\w@.\-]+$/i.test(href)) return href;
  let parsed;
  try { parsed = new URL(href); } catch { throw new Error(`${name} precisa ser uma ligação local ou URL HTTPS.`); }
  if (parsed.protocol !== 'https:') throw new Error(`${name} precisa usar HTTPS.`);
  return parsed.toString();
}

function validateSection(sectionKey, input) {
  if (!SECTION_KEYS.includes(sectionKey)) throw new Error('Secção não reconhecida.');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Conteúdo inválido.');

  const content = {};
  for (const [name, maxLength] of Object.entries(SECTION_LIMITS)) {
    if (name === 'imageUrl' && sectionKey === 'construction_hero') continue;
    content[name] = name.endsWith('Href')
      ? safeHref(input[name], name)
      : textField(input[name], name, maxLength, { required: ['kicker', 'title'].includes(name) });
  }

  if (sectionKey === 'main_hero') {
    content.titleEmphasis = textField(input.titleEmphasis, 'Segunda linha do título', SECTION_LIMITS.titleEmphasis);
    content.imageUrl = safePublicUrl(input.imageUrl);
    content.imageAlt = textField(input.imageAlt, 'Texto alternativo da imagem', SECTION_LIMITS.imageAlt);
  }

  if (sectionKey === 'construction_hero') {
    content.slides = Array.isArray(input.slides) ? input.slides.slice(0, 12).map((slide, index) => ({
      name: textField(slide.name, `Nome do destaque ${index + 1}`, 120, { required: true }),
      category: textField(slide.category, `Categoria do destaque ${index + 1}`, 120),
      alt: textField(slide.alt, `Texto alternativo do destaque ${index + 1}`, 250),
      src: safePublicUrl(slide.src, `Imagem do destaque ${index + 1}`)
    })) : [];
    if (!content.slides.length) throw new Error('Adicione pelo menos um destaque de projecto.');
  }

  return content;
}

function validateProject(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Dados do projecto inválidos.');
  const slug = textField(input.slug, 'Identificador', 100, { required: true })
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) throw new Error('O identificador precisa de letras ou números.');
  const status = textField(input.status, 'Estado', 40, { required: true });
  if (!PROJECT_STATUSES.includes(status)) throw new Error('Escolha um estado válido.');
  const order = Number.parseInt(input.sortOrder ?? 0, 10);
  if (!Number.isInteger(order) || order < 0 || order > 10000) throw new Error('A ordem precisa ser entre 0 e 10000.');

  return {
    slug,
    title: textField(input.title, 'Nome do projecto', 160, { required: true }),
    service: textField(input.service, 'Serviço', 160),
    description: textField(input.description, 'Descrição', 3000),
    client: textField(input.client, 'Cliente', 160),
    status,
    location: textField(input.location, 'Local', 160),
    isFeatured: Boolean(input.isFeatured),
    sortOrder: order
  };
}

function validateProjectImage(input) {
  const categoryKey = textField(input.categoryKey || 'construcao', 'Categoria da imagem', 40);
  if (!Object.hasOwn(CATEGORIES, categoryKey)) throw new Error('Categoria de imagem inválida.');
  return {
    altText: textField(input.altText, 'Texto alternativo', 250),
    categoryKey,
    sortOrder: Number.isInteger(Number(input.sortOrder)) ? Number(input.sortOrder) : 0
  };
}

module.exports = {
  CATEGORIES,
  SECTION_KEYS,
  PROJECT_STATUSES,
  safePublicUrl,
  safeHref,
  validateProject,
  validateProjectImage,
  validateSection
};
