
(function () {
  'use strict';

  let managedSiteData = null;

  function applyManagedSiteContent(data) {
    if (!data || typeof data !== 'object') return;
    managedSiteData = data;
    const mainHero = data.sections?.main_hero;
    if (mainHero) {
      const background = document.querySelector('.hero-main-background');
      const kicker = document.getElementById('hero-main-kicker');
      const title = document.getElementById('hero-title-main');
      const emphasis = document.getElementById('hero-title-emphasis');
      const description = document.getElementById('hero-description-text');
      if (background && mainHero.imageUrl) background.src = mainHero.imageUrl;
      if (background && mainHero.imageAlt) background.alt = mainHero.imageAlt;
      if (kicker) kicker.textContent = mainHero.kicker || '';
      if (title) title.textContent = mainHero.title || '';
      if (emphasis) emphasis.textContent = mainHero.titleEmphasis || '';
      if (description) description.textContent = mainHero.subtitle || '';
    }

    const construction = data.sections?.construction_hero;
    if (construction) {
      const textTargets = [
        ['construction-easy-kicker', construction.kicker],
        ['construction-easy-title', construction.title],
        ['construction-easy-title-emphasis', construction.titleEmphasis],
        ['construction-easy-body', construction.body]
      ];
      textTargets.forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element && typeof value === 'string') element.textContent = value;
      });
      const primary = document.getElementById('construction-easy-primary');
      const secondary = document.getElementById('construction-easy-secondary');
      if (primary) {
        primary.href = construction.primaryHref || '#visualizador';
        if (primary.firstChild) primary.firstChild.nodeValue = `${construction.primaryText || 'Explorar projectos'} `;
      }
      if (secondary) {
        secondary.href = construction.secondaryHref || '#modelagem-faseada';
        if (secondary.firstChild) secondary.firstChild.nodeValue = `${construction.secondaryText || 'Ver ampliação por fases'} `;
      }
      const image = document.getElementById('construction-showcase-image');
      if (image && construction.slides?.[0]) {
        image.src = construction.slides[0].src;
        image.alt = construction.slides[0].alt || construction.slides[0].name;
      }
    }

    const gallery = document.querySelector('.portfolio-gallery-grid');
    if (gallery && Array.isArray(data.projects)) {
      const labels = {
        construcao: 'Construção Civil',
        interiores: 'Design de Interiores',
        lighting: 'Lighting Design',
        '3d': 'Fotorrealismo 3D & V-Ray'
      };
      const cards = [];
      for (const project of data.projects) {
        for (const image of project.images || []) {
          const card = document.createElement('article');
          card.className = 'gallery-project';
          card.dataset.projectKey = project.slug;
          card.dataset.galleryCategory = image.categoryKey || 'construcao';
          const img = document.createElement('img');
          img.src = image.src;
          img.alt = image.alt || project.title;
          img.loading = 'lazy';
          const overlay = document.createElement('div');
          overlay.className = 'gallery-project-overlay';
          const label = document.createElement('span');
          label.textContent = labels[image.categoryKey] || project.service || 'Projecto Nexus';
          overlay.append(label);
          card.append(img, overlay);
          cards.push(card);
        }
      }
      if (cards.length) gallery.replaceChildren(...cards);
    }
  }

  async function loadManagedSiteContent() {
    try {
      const response = await fetch('/api/site', { headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      applyManagedSiteContent(await response.json());
    } catch (error) {
      console.info('Conteúdo gerido indisponível; a página estática continua activa.', error);
    }
  }

  function initBeforeAfterSlider() {
    const stage = document.querySelector('.before-after-stage');
    const beforeWrap = document.querySelector('.stage-image-wrap-before');
    const handle = document.querySelector('.split-handle');
    const readout = document.getElementById('split-percentage-readout');

    if (!stage || !beforeWrap || !handle) return;

    let isDragging = false;
    const beforeImage = beforeWrap.querySelector('.stage-image');

    function syncBeforeImageWidth() {
      if (beforeImage) beforeImage.style.width = `${stage.clientWidth}px`;
    }
    syncBeforeImageWidth();
    window.addEventListener('resize', syncBeforeImageWidth, { passive: true });

    function setSplitPosition(clientX) {
      const rect = stage.getBoundingClientRect();
      let offsetX = clientX - rect.left;
      let percentage = (offsetX / rect.width) * 100;

      // Clamp between 2% and 98%
      percentage = Math.max(2, Math.min(98, percentage));

      beforeWrap.style.width = `${percentage}%`;
      handle.style.left = `${percentage}%`;
      stage.classList.add('is-manual');
      stage.setAttribute('aria-valuenow', String(Math.round(percentage)));

      if (readout) {
        readout.textContent = `${Math.round(percentage)}% / ${Math.round(100 - percentage)}%`;
      }
    }

    // Mouse Events
    stage.addEventListener('mousedown', (e) => {
      isDragging = true;
      setSplitPosition(e.clientX);
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      setSplitPosition(e.clientX);
    });

    window.addEventListener('mouseup', () => {
      isDragging = false;
    });

    // Touch Events
    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        isDragging = true;
        setSplitPosition(e.touches[0].clientX);
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!isDragging || e.touches.length === 0) return;
      setSplitPosition(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchend', () => {
      isDragging = false;
    });

    stage.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const current = parseFloat(handle.style.left || '50');
      const next = Math.max(2, Math.min(98, current + (event.key === 'ArrowRight' ? 5 : -5)));
      const rect = stage.getBoundingClientRect();
      setSplitPosition(rect.left + rect.width * next / 100);
    });

    if ('IntersectionObserver' in window) {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        stage.classList.add('is-revealed');
        beforeWrap.style.width = '50%';
        handle.style.left = '50%';
        stage.setAttribute('aria-valuenow', '50');
        observer.disconnect();
      }, { threshold: 0.3 });
      revealObserver.observe(stage);
    } else {
      stage.classList.add('is-revealed');
      beforeWrap.style.width = '50%';
      handle.style.left = '50%';
    }
  }

  /* ==========================================================================
     2. SPATIAL VISUALIZER 3D HUD (Attachment 1)
     ========================================================================== */

  function initSpatialVisualizer() {
    const mainImg = document.getElementById('viewer-img-target');
    const camBtns = document.querySelectorAll('.cam-pill[data-camera]');
    const lightBtns = document.querySelectorAll('.light-btn');
    const btnZoomIn = document.getElementById('btn-viewer-zoom-in');
    const btnZoomOut = document.getElementById('btn-viewer-zoom-out');
    const btnFullscreen = document.getElementById('btn-viewer-fullscreen');
    const viewerFrame = document.querySelector('.viewer-viewport-box');
    const readoutFov = document.getElementById('viewer-telemetry-fov');

    if (!mainImg) return;

    let currentZoom = 1.0;

    // Camera viewpoints database
    const cameraViews = {
      'cam-ext-twilight': {
        src: '/assets/images/projeto1/10.jpeg',
        title: 'JARDIM FRONTAL',
        fov: '42°',
        exposure: '+0.1 EV',
        lat: '-8.83833°'
      },
      'cam-living-fire': {
        src: '/assets/images/projeto1/12.jpeg',
        title: 'SALA INTEGRADA',
        fov: '50°',
        exposure: '+0.0 EV',
        lat: '-8.83830°'
      },
      'cam-living-garden': {
        src: '/assets/images/projeto1/1.jpeg',
        title: 'ENTRADA PRINCIPAL',
        fov: '45°',
        exposure: '+0.0 EV',
        lat: '-8.83832°'
      },
      'cam-ext-night': {
        src: '/assets/images/projeto1/14.jpeg',
        title: 'PISCINA & DECK',
        fov: '38°',
        exposure: '+0.2 EV',
        lat: '-8.83835°'
      },
      'cam-cad-plan': {
        src: '/assets/images/projeto1/4.jpeg',
        title: 'PÁTIO PRIVATIVO',
        fov: '48°',
        exposure: '+0.1 EV',
        lat: '-8.83833°'
      }
    };

    // Camera Switch Handler
    camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        camBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const camKey = btn.getAttribute('data-camera');
        const viewData = cameraViews[camKey];

        if (viewData) {
          mainImg.classList.add('is-changing');
          mainImg.onload = () => mainImg.classList.remove('is-changing');
          mainImg.onerror = () => {
            mainImg.classList.remove('is-changing');
            console.error(`Unable to load visualizer image: ${viewData.src}`);
          };
          mainImg.src = viewData.src;
          if (mainImg.complete && mainImg.naturalWidth > 0) {
            mainImg.classList.remove('is-changing');
          }
          mainImg.alt = viewData.title;

          const hudTitle = document.getElementById('viewer-active-view-title');
          if (hudTitle) hudTitle.textContent = viewData.title;

          if (readoutFov) readoutFov.textContent = viewData.fov;
        }
      });
    });

    // Lighting Temperature Mode (Day, Twilight, Night)
    lightBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        lightBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const mode = btn.getAttribute('data-light-mode');
        mainImg.classList.remove('light-mode-day', 'light-mode-twilight', 'light-mode-night');
        if (mode === 'day') {
          mainImg.classList.add('light-mode-day');
        } else if (mode === 'twilight') {
          mainImg.classList.add('light-mode-twilight');
        } else if (mode === 'night') {
          mainImg.classList.add('light-mode-night');
        }
      });
    });

    // Zoom Lens Controls
    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', () => {
        if (currentZoom < 2.2) {
          currentZoom += 0.25;
          mainImg.style.transform = `scale(${currentZoom})`;
        }
      });
    }

    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', () => {
        if (currentZoom > 1.0) {
          currentZoom -= 0.25;
          mainImg.style.transform = `scale(${currentZoom})`;
        }
      });
    }

    // Fullscreen API
    if (btnFullscreen && viewerFrame) {
      btnFullscreen.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          viewerFrame.requestFullscreen().catch((err) => console.log(err));
        } else {
          document.exitFullscreen();
        }
      });
    }
  }

  /* ==========================================================================
     3. CADERNO DE MATERIAIS — FILTER & DETAIL MODAL
     ========================================================================== */

  /* ==========================================================================
     4. BIM TABLE SEARCH & FILTER
     ========================================================================== */

  function initBimTable() {
    const searchInput = document.getElementById('bim-search-input');
    const rows = document.querySelectorAll('.bim-table tbody tr');

    if (!searchInput || !rows.length) return;

    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();

      rows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        row.classList.toggle('is-filtered-out', !text.includes(query));
      });
    });
  }

  /* ==========================================================================
     5. FAQ ACCORDION (Attachment 3)
     ========================================================================== */

  function initFaqAccordion() {
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach((item) => {
      const btn = item.querySelector('.faq-question-btn');
      if (btn) {
        btn.addEventListener('click', () => {
          const isActive = item.classList.contains('active');

          faqItems.forEach((other) => other.classList.remove('active'));

          if (!isActive) {
            item.classList.add('active');
          }
        });
      }
    });
  }

  /* ==========================================================================
     6. CADERNO TÉCNICO PDF PREVIEW MODAL
     ========================================================================== */

  function initCadernoPdfModal() {
    const openBtns = document.querySelectorAll('.btn-open-caderno-modal');
    const modal = document.getElementById('modal-caderno-preview');
    const pageTabs = document.querySelectorAll('.caderno-page-tab');
    const pagePanels = document.querySelectorAll('.caderno-page-view');

    if (!modal) return;

    openBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        modal.classList.add('active');
      });
    });

    // Page Switching inside PDF simulation
    pageTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        pageTabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');

        const pageId = tab.getAttribute('data-page');
        pagePanels.forEach((panel) => {
          panel.classList.toggle('is-active', panel.getAttribute('data-page') === pageId);
        });
      });
    });

    const printButton = modal.querySelector('.btn-print-page');
    if (printButton) {
      printButton.addEventListener('click', () => window.print());
    }
  }

  /* ==========================================================================
     7. TECHNICAL STUDY APPOINTMENT / ESTIMATOR MODAL
     ========================================================================== */

  function initAppointmentModal() {
    const openBtns = document.querySelectorAll('.btn-open-appointment-modal');
    const modal = document.getElementById('modal-technical-appointment');
    const areaInput = document.getElementById('calc-area-range');
    const areaVal = document.getElementById('calc-area-display');
    const projectType = document.getElementById('calc-project-type');
    const estTime = document.getElementById('calc-est-time');
    const estDocs = document.getElementById('calc-est-docs');

    if (!modal) return;

    openBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        modal.classList.add('active');
      });
    });

    function updateCalculations() {
      if (!areaInput || !areaVal) return;
      const area = parseInt(areaInput.value, 10);
      areaVal.textContent = `${area} m²`;

      const type = projectType ? projectType.value : 'residencial';
      let weeks = 6;
      let renders = 12;

      if (type === 'residencial') {
        weeks = Math.round(4 + area / 150);
        renders = Math.round(8 + area / 50);
      } else if (type === 'comercial') {
        weeks = Math.round(6 + area / 200);
        renders = Math.round(14 + area / 60);
      } else if (type === 'requalificacao') {
        weeks = Math.round(5 + area / 120);
        renders = Math.round(10 + area / 40);
      }

      if (estTime) estTime.textContent = `~ ${weeks} semanas`;
      if (estDocs) estDocs.textContent = `${renders} renders 8K + Dossier BIM IFC`;
    }

    if (areaInput) {
      areaInput.addEventListener('input', updateCalculations);
    }
    if (projectType) {
      projectType.addEventListener('change', updateCalculations);
    }
    updateCalculations();

    const form = document.getElementById('appointment-form');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = document.getElementById('calc-client-name')?.value.trim() || '';
        const contact = document.getElementById('calc-client-contact')?.value.trim() || '';
        const location = document.getElementById('calc-location')?.value.trim() || '';
        const type = projectType?.options[projectType.selectedIndex]?.text || '';
        const area = areaInput?.value || '';
        const details = document.getElementById('calc-project-details')?.value.trim() || '';
        const message = [
          'Olá, gostaria de solicitar um orçamento preliminar.',
          '',
          `Nome/Empresa: ${name}`,
          `Contacto: ${contact}`,
          `Tipo de projeto: ${type}`,
          `Localização: ${location}`,
          `Área estimada: ${area} m²`,
          details ? `Detalhes: ${details}` : ''
        ].filter(Boolean).join('\n');

        window.open(`https://wa.me/244923000000?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
        modal.classList.remove('active');
      });
    }
  }

  /* ==========================================================================
     8. GLOBAL MODALS CLOSE LOGIC
     ========================================================================== */

  function initPortfolioGallery() {
    const filters = document.querySelectorAll('.gallery-filter');
    const projects = document.querySelectorAll('.gallery-project, #materiais .material-card');
    const heroSearch = document.getElementById('hero-project-search');
    const heroSearchInputs = heroSearch ? {
      service: heroSearch.querySelector('input[name="service"]'),
      project: heroSearch.querySelector('input[name="project"]'),
      status: heroSearch.querySelector('input[name="status"]')
    } : null;
    const lightbox = document.getElementById('modal-gallery-lightbox');
    const lightboxImage = document.getElementById('gallery-lightbox-image');
    const lightboxTitle = document.getElementById('gallery-lightbox-title');
    const lightboxCaption = document.getElementById('gallery-lightbox-caption');
    const projectCategory = document.getElementById('project-view-category');
    const projectDescription = document.getElementById('project-view-description');
    const projectClient = document.getElementById('project-view-client');
    const projectStatus = document.getElementById('project-view-status');
    const projectLocation = document.getElementById('project-view-location');
    const projectCount = document.getElementById('project-view-count');
    const thumbnails = document.getElementById('project-gallery-thumbnails');
    const prevButton = document.querySelector('.gallery-lightbox-prev');
    const nextButton = document.querySelector('.gallery-lightbox-next');
    const fallbackProjectData = {
      quilemba: {
        title: 'Residência Quilemba',
        category: 'Arquitectura · Interiores · Iluminação',
        client: 'Particular',
        status: 'Entregue',
        location: 'Lubango, Huíla',
        description: 'Residência contemporânea com áreas interiores e exteriores integradas, materiais naturais e iluminação pensada para diferentes momentos do dia.',
        images: Array.from({ length: 15 }, (_, index) => ({
          src: `/assets/images/projeto1/${index + 1}.jpeg`,
          alt: `Residência Quilemba — perspectiva ${String(index + 1).padStart(2, '0')}`
        }))
      },
      'villa-jardim': {
        title: 'Villa Jardim & Piscina',
        category: 'Arquitectura · Paisagismo',
        client: 'Particular',
        status: 'Em curso',
        location: 'Lubango, Huíla',
        description: 'Estudo residencial que reúne jardim, luz natural e espaços de convívio numa implantação aberta.',
        images: [
          { src: '/assets/images/i1.jpg', alt: 'Villa Jardim & Piscina — vista exterior ao entardecer' },
          { src: '/assets/images/i4.jpg', alt: 'Villa Jardim & Piscina — fachada e pátio' },
          { src: '/assets/images/projeto1/4.jpeg', alt: 'Villa Jardim & Piscina — pátio interior' },
          { src: '/assets/images/projeto1/14.jpeg', alt: 'Villa Jardim & Piscina — piscina e deck' }
        ]
      },
      'casa-horizonte': {
        title: 'Casa Horizonte',
        category: 'Arquitectura · Modelagem 3D',
        client: 'Particular',
        status: 'Entregue',
        location: 'Lubango, Huíla',
        description: 'Proposta residencial de linhas horizontais, vãos amplos e espaços organizados em torno da luz.',
        images: [
          { src: '/assets/images/hero_orthogonal_villa.jpg', alt: 'Casa Horizonte — visualização arquitectónica' },
          { src: '/assets/images/projeto1/8.jpeg', alt: 'Casa Horizonte — fachada contemporânea' },
          { src: '/assets/images/projeto1/6.jpeg', alt: 'Casa Horizonte — entrada e volumes' },
          { src: '/assets/images/projeto1/2.jpeg', alt: 'Casa Horizonte — vista de conjunto' }
        ]
      },
      'apartamento-essencial': {
        title: 'Apartamento Essencial',
        category: 'Interiores · Requalificação',
        client: 'Particular',
        status: 'Em curso',
        location: 'Lubango, Huíla',
        description: 'Requalificação de interiores com materiais de tons naturais, melhor aproveitamento da luz e uma circulação mais simples.',
        images: [
          { src: '/assets/images/i2.jpg', alt: 'Apartamento Essencial — sala de estar' },
          { src: '/assets/images/i5.jpg', alt: 'Apartamento Essencial — ambiente de leitura' },
          { src: '/assets/images/i7.jpg', alt: 'Apartamento Essencial — espaço antes e proposta' },
          { src: '/assets/images/projeto1/12.jpeg', alt: 'Apartamento Essencial — área social' },
          { src: '/assets/images/projeto1/15.jpeg', alt: 'Apartamento Essencial — cozinha integrada' }
        ]
      }
    };
    const projectData = managedSiteData?.projects?.length
      ? Object.fromEntries(managedSiteData.projects.map((project) => [project.slug, {
        ...project,
        category: project.service,
        images: (project.images || []).map((image) => ({ src: image.src, alt: image.alt }))
      }]))
      : fallbackProjectData;
    let activeProject = null;
    let activeImage = 0;
    let imageTransitionTimer = null;
    let searchCriteria = { category: 'construcao', project: '', status: '' };

    if (!lightbox || !lightboxImage || !lightboxTitle) return;

    function updateProjectImage() {
      const project = projectData[activeProject];
      if (!project) return;
      const image = project.images[activeImage];
      window.clearTimeout(imageTransitionTimer);
      lightboxImage.classList.add('is-changing');
      imageTransitionTimer = window.setTimeout(() => {
        lightboxImage.src = image.src;
        lightboxImage.alt = image.alt;
        if (lightboxCaption) lightboxCaption.textContent = image.alt;
        if (projectCount) projectCount.textContent = `${String(activeImage + 1).padStart(2, '0')} / ${String(project.images.length).padStart(2, '0')}`;
        if (thumbnails) {
          thumbnails.querySelectorAll('button').forEach((button, index) => {
            const selected = index === activeImage;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', String(selected));
          });
        }
        window.requestAnimationFrame(() => lightboxImage.classList.remove('is-changing'));
      }, 120);
    }

    function showProject(projectCard) {
      const key = projectCard.dataset.projectKey;
      const project = projectData[key];
      const source = projectCard.querySelector('img')?.getAttribute('src');
      if (!project) return;

      activeProject = key;
      activeImage = Math.max(0, project.images.findIndex((image) => image.src === source));
      lightboxTitle.textContent = project.title;
      if (projectCategory) projectCategory.textContent = project.category;
      if (projectDescription) projectDescription.textContent = project.description;
      if (projectClient) projectClient.textContent = project.client;
      if (projectStatus) projectStatus.textContent = project.status;
      if (projectLocation) projectLocation.textContent = project.location;
      if (thumbnails) {
        thumbnails.innerHTML = project.images.map((image, index) => `
          <button type="button" class="project-gallery-thumb${index === activeImage ? ' active' : ''}" aria-label="Ver imagem ${index + 1}: ${image.alt}" aria-pressed="${index === activeImage}">
            <img src="${image.src}" alt="" loading="lazy" />
          </button>
        `).join('');
        thumbnails.querySelectorAll('button').forEach((button, index) => {
          button.addEventListener('click', () => {
            activeImage = index;
            updateProjectImage();
          });
        });
      }
      updateProjectImage();
      lightbox.classList.add('active');
    }

    function showRelativeImage(step) {
      const project = projectData[activeProject];
      if (!project?.images.length) return;
      activeImage = (activeImage + step + project.images.length) % project.images.length;
      updateProjectImage();
    }

    function applyGalleryVisibility() {
      document.querySelectorAll('.gallery-project').forEach((project) => {
        const categories = (project.dataset.galleryCategory || '').split(' ');
        const projectDataForCard = projectData[project.dataset.projectKey];
        const matchesCategory = !searchCriteria.category || categories.includes(searchCriteria.category);
        const matchesProject = !searchCriteria.project || project.dataset.projectKey === searchCriteria.project;
        const matchesStatus = !searchCriteria.status || projectDataForCard?.status.toLowerCase() === searchCriteria.status;
        project.classList.toggle('is-filtered-out', !(matchesCategory && matchesProject && matchesStatus));
      });
    }

    filters.forEach((filter) => {
      const selected = filter.dataset.galleryFilter === searchCriteria.category;
      filter.classList.toggle('active', selected);
      filter.setAttribute('aria-pressed', String(selected));
      filter.addEventListener('click', () => {
        const clearFilter = filter.classList.contains('active');
        const category = clearFilter ? '' : filter.dataset.galleryFilter;
        searchCriteria = { category, project: '', status: '' };
        filters.forEach((item) => {
          const selected = !clearFilter && item === filter;
          item.classList.toggle('active', selected);
          item.setAttribute('aria-pressed', String(selected));
        });
        if (heroSearchInputs?.service && heroSearchInputs.project && heroSearchInputs.status) {
          heroSearchInputs.service.value = category;
          heroSearchInputs.project.value = '';
          heroSearchInputs.status.value = '';
          heroSearch.querySelectorAll('input[type="hidden"]').forEach((control) => {
            control.dispatchEvent(new Event('change', { bubbles: true }));
          });
        }
        applyGalleryVisibility();
      });
    });

    if (heroSearchInputs?.service) heroSearchInputs.service.value = searchCriteria.category;
    applyGalleryVisibility();

    if (heroSearch && heroSearchInputs?.service && heroSearchInputs.project && heroSearchInputs.status) {
      heroSearch.addEventListener('submit', (event) => {
        event.preventDefault();
        searchCriteria = {
          category: heroSearchInputs.service.value,
          project: heroSearchInputs.project.value,
          status: heroSearchInputs.status.value
        };
        filters.forEach((filter) => {
          const selected = Boolean(searchCriteria.category) && filter.dataset.galleryFilter === searchCriteria.category;
          filter.classList.toggle('active', selected);
          filter.setAttribute('aria-pressed', String(selected));
        });
        applyGalleryVisibility();
        document.getElementById('visualizador')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    projects.forEach((project) => {
      project.tabIndex = 0;
      project.setAttribute('role', 'button');
      project.setAttribute('aria-label', `Abrir projecto ${projectData[project.dataset.projectKey]?.title || 'Nexus'}`);
      project.addEventListener('click', () => showProject(project));
      project.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showProject(project);
        }
      });
    });

    prevButton?.addEventListener('click', () => showRelativeImage(-1));
    nextButton?.addEventListener('click', () => showRelativeImage(1));
    window.addEventListener('keydown', (event) => {
      if (!lightbox?.classList.contains('active')) return;
      if (event.key === 'ArrowLeft') showRelativeImage(-1);
      if (event.key === 'ArrowRight') showRelativeImage(1);
    });
  }

  function initModalsClose() {
    const allModals = document.querySelectorAll('.modal-backdrop');

    allModals.forEach((modal) => {
      const closeBtn = modal.querySelector('.modal-close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          modal.classList.remove('active');
        });
      }

      // Close on backdrop click outside window
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('active');
        }
      });
    });

    // Close on ESC key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        allModals.forEach((modal) => modal.classList.remove('active'));
      }
    });
  }

  /* ==========================================================================
     9. REAL-TIME LUANDA CLOCK & MOUSE CAD CROSSHAIR
     ========================================================================== */

  function initTelemetryClockAndCursor() {
    const clockElem = document.getElementById('ticker-clock-readout');
    const cursor = document.querySelector('.custom-cursor');
    const coordElem = document.querySelector('.cursor-coords');

    // Update Luanda Time (WAT is UTC+1)
    function updateClock() {
      if (!clockElem) return;
      const now = new Date();
      // Calculate UTC+1
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const luandaTime = new Date(utc + 3600000);
      const hours = String(luandaTime.getHours()).padStart(2, '0');
      const minutes = String(luandaTime.getMinutes()).padStart(2, '0');
      const seconds = String(luandaTime.getSeconds()).padStart(2, '0');
      clockElem.textContent = `${hours}:${minutes}:${seconds} WAT (LUANDA)`;
    }

    setInterval(updateClock, 1000);
    updateClock();

    // Scale Switcher on top bar
    const scaleBtn = document.getElementById('btn-scale-toggle');
    if (scaleBtn) {
      scaleBtn.addEventListener('click', () => {
        const is100 = scaleBtn.textContent.includes('1:100');
        scaleBtn.innerHTML = is100 ? 'ESCALA: <strong>1:50</strong>' : 'ESCALA: <strong>1:100</strong>';
      });
    }

    // Cursor Follower
    if (cursor && coordElem) {
      window.addEventListener('mousemove', (e) => {
        cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        const cadX = (e.clientX * 0.42).toFixed(2).padStart(6, '0');
        const cadY = (e.clientY * 0.42).toFixed(2).padStart(6, '0');
        coordElem.textContent = `CAD X:${cadX} Y:${cadY}`;
      });
    }
  }

  function initHeroSearchButtons() {
    const dropdowns = Array.from(document.querySelectorAll('.hero-search-dropdown'));
    if (!dropdowns.length) return;

    const closeDropdown = (dropdown, returnFocus = false) => {
      const trigger = dropdown.querySelector('.hero-search-select');
      const menu = dropdown.querySelector('.hero-search-menu');
      if (!trigger || !menu || menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus();
    };

    dropdowns.forEach((dropdown) => {
      const trigger = dropdown.querySelector('.hero-search-select');
      const input = dropdown.querySelector('input[type="hidden"]');
      const valueLabel = dropdown.querySelector('.hero-search-value');
      const menu = dropdown.querySelector('.hero-search-menu');
      const options = Array.from(dropdown.querySelectorAll('.hero-search-option'));
      if (!trigger || !input || !valueLabel || !menu) return;

      const syncSelectedOption = () => {
        const selected = options.find((option) => option.dataset.value === input.value) || options[0];
        if (selected) valueLabel.textContent = selected.textContent.trim();
        options.forEach((option) => option.setAttribute('aria-selected', String(option === selected)));
      };

      input.addEventListener('change', syncSelectedOption);
      syncSelectedOption();

      trigger.addEventListener('click', () => {
        const shouldOpen = menu.hidden;
        dropdowns.forEach((item) => closeDropdown(item));
        menu.hidden = !shouldOpen;
        trigger.setAttribute('aria-expanded', String(shouldOpen));
      });

      options.forEach((option) => option.addEventListener('click', () => {
        input.value = option.dataset.value || '';
        input.dispatchEvent(new Event('change', { bubbles: true }));
        closeDropdown(dropdown, true);
      }));
    });

    document.addEventListener('click', (event) => {
      dropdowns.forEach((dropdown) => {
        if (!dropdown.contains(event.target)) closeDropdown(dropdown);
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      dropdowns.forEach((dropdown) => closeDropdown(dropdown, true));
    });
  }

  function initScrollDrivenRibbon() {
    const section = document.querySelector('.visual-ribbon-section');
    const track = document.querySelector('.visual-ribbon-track');
    if (!section || !track) return;

    let maxScroll = 0;
    let stickyTop = 0;
    let trackTop = 0;
    let trackHeight = 0;
    let scrollFrame = 0;

    const clearTrackPosition = () => {
      track.style.removeProperty('position');
      track.style.removeProperty('top');
      track.style.removeProperty('left');
      track.style.removeProperty('width');
      track.style.removeProperty('z-index');
    };

    const updatePosition = () => {
      const sectionTop = window.scrollY + section.getBoundingClientRect().top;
      const start = sectionTop + trackTop - stickyTop;
      const end = start + maxScroll;

      if (window.scrollY < start) {
        clearTrackPosition();
        track.scrollLeft = 0;
        return;
      }

      if (maxScroll > 0 && window.scrollY < end) {
        const progress = (window.scrollY - start) / maxScroll;
        const sectionLeft = section.getBoundingClientRect().left;
        track.style.position = 'fixed';
        track.style.top = `${stickyTop}px`;
        track.style.left = `${sectionLeft}px`;
        track.style.width = `${section.clientWidth}px`;
        track.style.zIndex = '10';
        track.scrollLeft = maxScroll * progress;
        return;
      }

      track.style.position = 'absolute';
      track.style.top = `${trackTop + maxScroll}px`;
      track.style.left = '0';
      track.style.width = '100%';
      track.style.removeProperty('z-index');
      track.scrollLeft = maxScroll;
    };

    const measureRibbon = () => {
      clearTrackPosition();
      trackTop = track.offsetTop;
      trackHeight = track.offsetHeight;
      maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      section.style.height = `${trackTop + trackHeight + maxScroll}px`;
      stickyTop = Math.max(16, window.innerHeight - trackHeight - 16);
      updatePosition();
    };

    window.addEventListener('scroll', () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        updatePosition();
      });
    }, { passive: true });

    window.addEventListener('resize', measureRibbon, { passive: true });
    window.addEventListener('load', measureRibbon, { once: true });
    measureRibbon();
  }

    function initConstructionShowcaseCarousel() {
      const image = document.getElementById('construction-showcase-image');
      const name = document.getElementById('construction-showcase-name');
      const category = document.getElementById('construction-showcase-category');
      const counter = document.getElementById('construction-showcase-counter');
      const dotsContainer = document.querySelector('.construction-easy-dots');
      const arrows = Array.from(document.querySelectorAll('.construction-easy-arrow'));

      if (!image || !name || !category || !counter) return;

      const fallbackSlides = [
        { src: '/assets/images/hero_orthogonal_villa.jpg', alt: 'Casa Horizonte — visualização arquitectónica', name: 'Casa Horizonte', category: 'ARQUITECTURA · RESIDENCIAL' },
        { src: '/assets/images/projeto1/14.jpeg', alt: 'Residência Quilemba — piscina e deck', name: 'Residência Quilemba', category: 'ARQUITECTURA · EXTERIORES' },
        { src: '/assets/images/i4.jpg', alt: 'Villa Jardim — fachada e pátio', name: 'Villa Jardim', category: 'ARQUITECTURA · PAISAGISMO' }
      ];
      const slides = managedSiteData?.sections?.construction_hero?.slides?.length
        ? managedSiteData.sections.construction_hero.slides.map((slide) => ({
          src: slide.src,
          alt: slide.alt || slide.name,
          name: slide.name,
          category: slide.category
        }))
        : fallbackSlides;
      if (dotsContainer && managedSiteData?.sections?.construction_hero?.slides?.length) {
        dotsContainer.replaceChildren(...slides.map((slide, index) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = `construction-easy-dot${index === 0 ? ' is-active' : ''}`;
          dot.dataset.constructionSlide = String(index);
          dot.setAttribute('aria-label', `Mostrar ${slide.name}`);
          dot.setAttribute('aria-pressed', String(index === 0));
          return dot;
        }));
      }
      const dots = Array.from(document.querySelectorAll('.construction-easy-dot'));
      let activeIndex = 0;
      let changeTimer;

      if (!slides.length || (dotsContainer && !dots.length)) return;

      const showSlide = (index) => {
        activeIndex = (index + slides.length) % slides.length;
        const slide = slides[activeIndex];
        image.classList.add('is-changing');
        window.clearTimeout(changeTimer);
        changeTimer = window.setTimeout(() => {
          image.src = slide.src;
          image.alt = slide.alt;
          name.textContent = slide.name;
          category.textContent = slide.category;
          counter.innerHTML = `${String(activeIndex + 1).padStart(2, '0')} <i>/</i> ${String(slides.length).padStart(2, '0')}`;
          window.requestAnimationFrame(() => image.classList.remove('is-changing'));
        }, 150);

        dots.forEach((dot, dotIndex) => {
          const isActive = dotIndex === activeIndex;
          dot.classList.toggle('is-active', isActive);
          dot.setAttribute('aria-pressed', String(isActive));
        });
      };

      dots.forEach((dot, index) => dot.addEventListener('click', () => showSlide(index)));
      arrows.forEach((arrow) => arrow.addEventListener('click', () => {
        showSlide(activeIndex + (arrow.dataset.constructionDirection === 'previous' ? -1 : 1));
      }));
      showSlide(0);
    }

    // Hero 3D WebGL / 8K Render Mode Toggle
    function initHero3dToggle() {
      const btnToggle = document.getElementById('btn-toggle-hero-3d');
      const container3D = document.getElementById('hero-3d-canvas-container');
      const imgDisplay = document.getElementById('hero-display-img');

      if (!btnToggle || !container3D || !imgDisplay) return;

      btnToggle.addEventListener('click', () => {
        const is3DActive = container3D.classList.contains('is-visible');
        if (is3DActive) {
          container3D.classList.remove('is-visible');
          imgDisplay.classList.remove('is-hidden');
          btnToggle.textContent = '3D INTERATIVO (WEBGL)';
          btnToggle.classList.remove('active');
        } else {
          container3D.classList.add('is-visible');
          imgDisplay.classList.add('is-hidden');
          btnToggle.textContent = 'RENDER FOTORREALISTA';
          btnToggle.classList.add('active');
          window.dispatchEvent(new Event('resize'));
        }
      });
    }

    /* ==========================================================================
       INIT ALL
       ========================================================================== */

    document.addEventListener('DOMContentLoaded', () => {
      initBeforeAfterSlider();
      initSpatialVisualizer();
      initBimTable();
      initFaqAccordion();
      initCadernoPdfModal();
      initAppointmentModal();
      initHeroSearchButtons();
      initScrollDrivenRibbon();
      initModalsClose();
      initTelemetryClockAndCursor();
      initHero3dToggle();
      loadManagedSiteContent().finally(() => {
        initPortfolioGallery();
        initConstructionShowcaseCarousel();
      });
    });
  })();
