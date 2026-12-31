const { hashPassword, verifyPassword } = require('../../domain/admin-auth');

const defaultSections = {
  main_hero: {
    kicker: 'NEXUS DIC · LUBANGO, ANGOLA',
    title: 'Arquitectura com propósito,',
    titleEmphasis: 'espaços para viver.',
    subtitle: 'Criamos espaços que aproximam a sua visão da vida real — da primeira ideia à obra.',
    imageUrl: '/assets/images/i1.jpg',
    imageAlt: 'Residência contemporânea iluminada ao entardecer, com piscina e jardim'
  },
  construction_hero: {
    kicker: 'NEXUS DIC · PROJECTOS COM IDENTIDADE',
    title: 'Espaços com',
    titleEmphasis: 'identidade.',
    body: 'Da primeira ideia à construção, damos forma a projectos pensados para crescer consigo e com a sua família.',
    primaryText: 'Explorar projectos',
    primaryHref: '#visualizador',
    secondaryText: 'Ver ampliação por fases',
    secondaryHref: '#modelagem-faseada',
    slides: [
      { name: 'Casa Horizonte', category: 'ARQUITECTURA · RESIDENCIAL', alt: 'Casa Horizonte — visualização arquitectónica', src: '/assets/images/hero_orthogonal_villa.jpg' },
      { name: 'Residência Quilemba', category: 'ARQUITECTURA · EXTERIORES', alt: 'Residência Quilemba — piscina e deck', src: '/assets/images/projeto1/14.jpeg' },
      { name: 'Villa Jardim', category: 'ARQUITECTURA · PAISAGISMO', alt: 'Villa Jardim — fachada e pátio', src: '/assets/images/i4.jpg' }
    ]
  }
};

const defaultProjects = [
  {
    slug: 'quilemba', title: 'Residência Quilemba', service: 'Arquitectura · Interiores · Iluminação',
    description: 'Residência contemporânea com áreas interiores e exteriores integradas, materiais naturais e iluminação pensada para diferentes momentos do dia.',
    client: 'Particular', status: 'Entregue', location: 'Lubango, Huíla', isFeatured: true, sortOrder: 1,
    images: Array.from({ length: 15 }, (_, index) => ({
      src: `/assets/images/projeto1/${index + 1}.jpeg`,
      alt: `Residência Quilemba — perspectiva ${String(index + 1).padStart(2, '0')}`,
      categoryKey: ['construcao', 'interiores', 'construcao', 'construcao', '3d', '3d', '3d', 'construcao', 'interiores', 'lighting', 'interiores', 'lighting', '3d', '3d', '3d'][index]
    }))
  },
  {
    slug: 'villa-jardim', title: 'Villa Jardim & Piscina', service: 'Arquitectura · Paisagismo',
    description: 'Estudo residencial que reúne jardim, luz natural e espaços de convívio numa implantação aberta.',
    client: 'Particular', status: 'Em curso', location: 'Lubango, Huíla', isFeatured: false, sortOrder: 2,
    images: [
      { src: '/assets/images/i1.jpg', alt: 'Villa Jardim & Piscina — vista exterior ao entardecer', categoryKey: 'construcao' },
      { src: '/assets/images/i4.jpg', alt: 'Villa Jardim & Piscina — fachada e pátio', categoryKey: '3d' },
      { src: '/assets/images/projeto1/4.jpeg', alt: 'Villa Jardim & Piscina — pátio interior', categoryKey: 'interiores' },
      { src: '/assets/images/projeto1/14.jpeg', alt: 'Villa Jardim & Piscina — piscina e deck', categoryKey: 'lighting' }
    ]
  },
  {
    slug: 'casa-horizonte', title: 'Casa Horizonte', service: 'Arquitectura · Modelagem 3D',
    description: 'Proposta residencial de linhas horizontais, vãos amplos e espaços organizados em torno da luz.',
    client: 'Particular', status: 'Entregue', location: 'Lubango, Huíla', isFeatured: false, sortOrder: 3,
    images: [
      { src: '/assets/images/hero_orthogonal_villa.jpg', alt: 'Casa Horizonte — visualização arquitectónica', categoryKey: '3d' },
      { src: '/assets/images/projeto1/8.jpeg', alt: 'Casa Horizonte — fachada contemporânea', categoryKey: 'construcao' },
      { src: '/assets/images/projeto1/6.jpeg', alt: 'Casa Horizonte — entrada e volumes', categoryKey: 'construcao' },
      { src: '/assets/images/projeto1/2.jpeg', alt: 'Casa Horizonte — vista de conjunto', categoryKey: '3d' }
    ]
  },
  {
    slug: 'apartamento-essencial', title: 'Apartamento Essencial', service: 'Interiores · Requalificação',
    description: 'Requalificação de interiores com materiais de tons naturais, melhor aproveitamento da luz e uma circulação mais simples.',
    client: 'Particular', status: 'Em curso', location: 'Lubango, Huíla', isFeatured: false, sortOrder: 4,
    images: [
      { src: '/assets/images/i2.jpg', alt: 'Apartamento Essencial — sala de estar', categoryKey: 'interiores' },
      { src: '/assets/images/i5.jpg', alt: 'Apartamento Essencial — ambiente de leitura', categoryKey: 'interiores' },
      { src: '/assets/images/i7.jpg', alt: 'Apartamento Essencial — espaço antes e proposta', categoryKey: 'interiores' },
      { src: '/assets/images/projeto1/12.jpeg', alt: 'Apartamento Essencial — área social', categoryKey: 'lighting' },
      { src: '/assets/images/projeto1/15.jpeg', alt: 'Apartamento Essencial — cozinha integrada', categoryKey: 'interiores' }
    ]
  }
];

async function seedDefaults(prisma) {
  for (const [sectionKey, content] of Object.entries(defaultSections)) {
    await prisma.siteSection.upsert({
      where: { sectionKey },
      create: { sectionKey, content },
      update: {}
    });
  }

  for (const project of defaultProjects) {
    const { images, ...projectData } = project;
    const created = await prisma.project.upsert({
      where: { slug: project.slug },
      create: {
        ...projectData,
        images: {
          create: images.map((image, sortOrder) => ({
            imageUrl: image.src,
            altText: image.alt,
            categoryKey: image.categoryKey,
            sortOrder
          }))
        }
      },
      update: {}
    });

    if (images.length && !(await prisma.projectImage.count({ where: { projectId: created.id } }))) {
      await prisma.projectImage.createMany({
        data: images.map((image, sortOrder) => ({
          projectId: created.id,
          imageUrl: image.src,
          altText: image.alt,
          categoryKey: image.categoryKey,
          sortOrder
        }))
      });
    }
  }
}

async function seedAdminAccount(prisma, { email, password }) {
  const current = await prisma.adminAccount.findUnique({ where: { id: 'primary' } });
  const passwordMatches = current ? await verifyPassword(password, current.passwordHash) : false;
  const passwordHash = passwordMatches ? current.passwordHash : await hashPassword(password);

  return prisma.adminAccount.upsert({
    where: { id: 'primary' },
    create: { id: 'primary', email, passwordHash },
    update: { email, passwordHash }
  });
}

module.exports = { defaultProjects, defaultSections, seedAdminAccount, seedDefaults };
