(() => {
  'use strict';

  let csrfToken = '';
  let projects = [];
  let sections = {};
  let selectedProjectId = '';
  let toastTimer = 0;

  const loginScreen = document.getElementById('login-screen');
  const backoffice = document.getElementById('backoffice');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');

  async function api(url, options = {}) {
    const headers = new Headers(options.headers || {});
    const method = String(options.method || 'GET').toUpperCase();
    const isFormData = options.body instanceof FormData;
    if (options.body !== undefined && !isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) headers.set('X-CSRF-Token', csrfToken);
    const response = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
      body: options.body !== undefined && !isFormData && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Não foi possível concluir o pedido.');
    return data;
  }

  function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.toggle('is-error', isError);
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3600);
  }

  function showLogin(message = '') {
    backoffice.hidden = true;
    loginScreen.hidden = false;
    loginError.textContent = message;
  }

  async function enterBackoffice(email) {
    loginScreen.hidden = true;
    backoffice.hidden = false;
    document.getElementById('admin-email').textContent = email;
    await loadAllContent();
  }

  function setView(viewName) {
    const labels = {
      overview: 'Visão geral',
      'main-hero': 'Hero principal',
      'complete-projects': 'Projectos Completos',
      'project-gallery': 'Galeria de projectos',
      'construction-hero': 'Construção Fácil',
      media: 'Biblioteca de imagens'
    };
    document.querySelectorAll('[data-panel]').forEach((panel) => {
      const active = panel.dataset.panel === viewName;
      panel.hidden = !active;
      panel.classList.toggle('is-visible', active);
    });
    document.querySelectorAll('.nav-item').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.view === viewName);
    });
    document.getElementById('page-heading').textContent = labels[viewName] || 'Backoffice';
    if (viewName === 'media') loadMediaLibrary().catch((error) => showToast(error.message, true));
  }

  function fillForm(form, values) {
    for (const [name, value] of Object.entries(values || {})) {
      const field = form.elements.namedItem(name);
      if (!field) continue;
      if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = Boolean(value);
      else field.value = value ?? '';
    }
  }

  function setUpdatedAt(sectionKey, value) {
    const target = document.querySelector(`[data-updated="${sectionKey}"]`);
    if (!target) return;
    target.textContent = value ? `Última alteração: ${new Date(value).toLocaleString('pt-AO')}` : '';
  }

  async function loadAllContent() {
    const [sectionResponse, projectResponse] = await Promise.all([
      api('/api/admin/sections'),
      api('/api/admin/projects')
    ]);
    sections = sectionResponse.sections || {};
    projects = projectResponse.projects || [];
    renderSections();
    renderProjects();
    renderDashboard();
  }

  function renderSections() {
    const main = sections.main_hero || {};
    fillForm(document.getElementById('main-hero-form'), main);
    renderHeroPreview(main.imageUrl, main.imageAlt);
    setUpdatedAt('main_hero', main.updatedAt);

    const construction = sections.construction_hero || {};
    fillForm(document.getElementById('construction-hero-form'), construction);
    renderConstructionSlides(construction.slides || []);
    setUpdatedAt('construction_hero', construction.updatedAt);
  }

  function renderDashboard() {
    document.getElementById('stat-projects').textContent = String(projects.length).padStart(2, '0');
    document.getElementById('stat-images').textContent = String(projects.reduce((total, project) => total + project.images.length, 0)).padStart(2, '0');
    document.getElementById('stat-slides').textContent = String(sections.construction_hero?.slides?.length || 0).padStart(2, '0');
  }

  function renderHeroPreview(url, alt) {
    const preview = document.getElementById('main-hero-preview');
    preview.replaceChildren();
    if (!url) return;
    const image = document.createElement('img');
    image.src = url;
    image.alt = alt || 'Pré-visualização do hero principal';
    preview.append(image);
  }

  function renderProjects() {
    const lists = [
      {
        element: document.getElementById('project-list'),
        count: document.getElementById('project-list-count'),
        emptyMessage: 'Ainda não existem projectos. Crie o primeiro para começar.'
      },
      {
        element: document.getElementById('gallery-project-list'),
        count: document.getElementById('gallery-project-list-count'),
        emptyMessage: 'Ainda não existem projectos para organizar.'
      }
    ];
    for (const list of lists) {
      list.element.replaceChildren();
      list.count.textContent = `${projects.length} registos`;
      if (!projects.length) list.element.append(emptyState(list.emptyMessage));
      for (const project of projects) list.element.append(createProjectListItem(project));
    }
    renderDashboard();
  }

  function createProjectListItem(project) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `project-list-item${selectedProjectId === project.id ? ' is-active' : ''}`;
    const image = document.createElement('img');
    image.src = project.images[0]?.src || '/assets/logo.png';
    image.alt = '';
    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = project.title;
    const status = document.createElement('small');
    status.textContent = `${project.status} · ${project.images.length} imagens`;
    text.append(title, status);
    button.append(image, text);
    button.addEventListener('click', () => selectProject(project.id));
    return button;
  }

  function emptyState(message) {
    const element = document.createElement('div');
    element.className = 'empty-state';
    element.textContent = message;
    return element;
  }

  function projectById(id) { return projects.find((project) => project.id === id) || null; }

  function selectProject(id) {
    const project = projectById(id);
    if (!project) return;
    selectedProjectId = project.id;
    document.getElementById('project-editor-empty').hidden = true;
    const editor = document.getElementById('project-editor');
    editor.hidden = false;
    const form = document.getElementById('project-details-form');
    fillForm(form, { ...project, id: project.id, sortOrder: project.sortOrder, isFeatured: project.isFeatured });
    document.getElementById('project-form-label').textContent = 'PROJECTO / EDITAR';
    document.getElementById('project-form-title').textContent = project.title;
    document.getElementById('delete-project-button').hidden = false;
    document.getElementById('gallery-project-empty').hidden = true;
    document.getElementById('project-images-section').hidden = false;
    document.getElementById('gallery-project-title').textContent = project.title;
    renderProjectImages(project);
    renderProjects();
  }

  function startNewProject() {
    selectedProjectId = '';
    document.getElementById('project-editor-empty').hidden = true;
    const editor = document.getElementById('project-editor');
    editor.hidden = false;
    const form = document.getElementById('project-details-form');
    form.reset();
    form.elements.namedItem('id').value = '';
    form.elements.namedItem('status').value = 'Em curso';
    form.elements.namedItem('sortOrder').value = String(projects.length + 1);
    document.getElementById('project-form-label').textContent = 'NOVO PROJECTO';
    document.getElementById('project-form-title').textContent = 'Dados do projecto';
    document.getElementById('delete-project-button').hidden = true;
    document.getElementById('project-images-section').hidden = true;
    document.getElementById('gallery-project-empty').hidden = false;
    renderProjects();
    document.getElementById('project-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderProjectImages(project) {
    const container = document.getElementById('project-images');
    container.replaceChildren();
    document.getElementById('project-images-count').textContent = `${project.images.length} imagens`;
    if (!project.images.length) container.append(emptyState('Este projecto ainda não tem imagens.'));
    project.images.forEach((image, index) => {
      const row = document.createElement('article');
      row.className = 'project-image-row';
      const preview = document.createElement('img');
      preview.src = image.src;
      preview.alt = image.alt || '';
      const fields = document.createElement('div');
      fields.className = 'project-image-fields';
      const altLabel = document.createElement('label');
      altLabel.textContent = 'Texto alternativo';
      const altInput = document.createElement('input');
      altInput.value = image.alt || '';
      altInput.maxLength = 250;
      altLabel.append(altInput);
      const categoryLabel = document.createElement('label');
      categoryLabel.textContent = 'Categoria';
      const categorySelect = document.createElement('select');
      const categories = [
        ['construcao', 'Construção Civil'],
        ['interiores', 'Design de Interiores'],
        ['lighting', 'Lighting Design'],
        ['3d', 'Fotorrealismo 3D & V-Ray']
      ];
      for (const [value, label] of categories) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        categorySelect.append(option);
      }
      categorySelect.value = image.categoryKey;
      categoryLabel.append(categorySelect);
      fields.append(altLabel, categoryLabel);
      const actions = document.createElement('div');
      actions.className = 'image-actions';
      actions.append(
        actionButton('↑', 'Mover imagem para cima', index === 0, () => moveProjectImage(project, index, -1)),
        actionButton('↓', 'Mover imagem para baixo', index === project.images.length - 1, () => moveProjectImage(project, index, 1)),
        actionButton('Guardar', 'Guardar imagem', false, () => saveProjectImage(project, image, index, altInput.value, categorySelect.value)),
        actionButton('×', 'Remover imagem', false, () => removeProjectImage(project, image))
      );
      row.append(preview, fields, actions);
      container.append(row);
    });
  }

  function actionButton(label, title, disabled, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `icon-button${label === '×' ? ' is-danger' : ''}`;
    button.textContent = label;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.disabled = disabled;
    button.addEventListener('click', action);
    return button;
  }

  async function refreshSelectedProject() {
    const response = await api('/api/admin/projects');
    projects = response.projects || [];
    const current = projectById(selectedProjectId);
    renderProjects();
    if (current) selectProject(current.id);
    else {
      selectedProjectId = '';
      document.getElementById('project-editor').hidden = true;
      document.getElementById('project-editor-empty').hidden = false;
      document.getElementById('project-images-section').hidden = true;
      document.getElementById('gallery-project-empty').hidden = false;
    }
  }

  async function saveProjectImage(project, image, sortOrder, altText, categoryKey) {
    await api(`/api/admin/projects/${project.id}/images/${image.id}`, {
      method: 'PUT', body: { altText, categoryKey, sortOrder }
    });
    showToast('Imagem actualizada.');
    await refreshSelectedProject();
  }

  async function removeProjectImage(project, image) {
    if (!window.confirm('Remover esta imagem do projecto?')) return;
    await api(`/api/admin/projects/${project.id}/images/${image.id}`, { method: 'DELETE' });
    showToast('Imagem removida do projecto.');
    await refreshSelectedProject();
  }

  async function moveProjectImage(project, index, direction) {
    const next = index + direction;
    if (next < 0 || next >= project.images.length) return;
    const images = [...project.images];
    [images[index], images[next]] = [images[next], images[index]];
    await Promise.all(images.map((image, sortOrder) => api(`/api/admin/projects/${project.id}/images/${image.id}`, {
      method: 'PUT', body: { altText: image.alt, categoryKey: image.categoryKey, sortOrder }
    })));
    showToast('Ordem das imagens actualizada.');
    await refreshSelectedProject();
  }

  function renderConstructionSlides(slides) {
    const container = document.getElementById('construction-slides');
    container.replaceChildren();
    if (!slides.length) container.append(emptyState('Adicione um slide para apresentar um projecto.'));
    slides.forEach((slide, index) => {
      const article = document.createElement('article');
      article.className = 'slide-editor';
      article.dataset.slideIndex = String(index);
      const image = document.createElement('img');
      image.src = slide.src || '/assets/logo.png';
      image.alt = slide.alt || '';
      const fields = document.createElement('div');
      fields.className = 'slide-fields';
      fields.append(
        makeSlideField('Nome do destaque', 'name', slide.name),
        makeSlideField('Categoria', 'category', slide.category),
        makeSlideField('Texto alternativo', 'alt', slide.alt),
        makeSlideField('Endereço da imagem', 'src', slide.src, 'slide-image-url')
      );
      const actions = document.createElement('div');
      actions.className = 'slide-actions';
      actions.append(
        actionButton('↑', 'Mover slide para cima', index === 0, () => moveSlide(index, -1)),
        actionButton('↓', 'Mover slide para baixo', index === slides.length - 1, () => moveSlide(index, 1)),
        actionButton('×', 'Remover slide', false, () => removeSlide(index))
      );
      article.append(image, fields, actions);
      container.append(article);
      const upload = document.createElement('input');
      upload.type = 'file';
      upload.accept = 'image/jpeg,image/png,image/webp';
      upload.className = 'slide-file-input';
      upload.setAttribute('aria-label', `Carregar imagem para ${slide.name || `slide ${index + 1}`}`);
      upload.hidden = true;
      article.append(upload);
      const uploadButton = document.createElement('button');
      uploadButton.type = 'button';
      uploadButton.className = 'slide-upload-trigger';
      uploadButton.textContent = 'Substituir imagem';
      uploadButton.addEventListener('click', () => upload.click());
      fields.append(uploadButton);
      upload.addEventListener('change', async () => {
        if (!upload.files?.[0]) return;
        try {
          const media = await uploadMedia(upload.files[0]);
          article.querySelector('[data-slide-field="src"]').value = media.url;
          image.src = media.url;
          showToast('Imagem carregada. Guarde as alterações para publicar.');
        } catch (error) { showToast(error.message, true); }
      });
    });
  }

  function makeSlideField(labelText, field, value, extraClass = '') {
    const label = document.createElement('label');
    label.textContent = labelText;
    if (extraClass) label.classList.add(extraClass);
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value || '';
    input.dataset.slideField = field;
    input.maxLength = field === 'src' ? 2048 : 250;
    label.append(input);
    return label;
  }

  function collectConstructionSlides() {
    return Array.from(document.querySelectorAll('.slide-editor')).map((article) => ({
      name: article.querySelector('[data-slide-field="name"]').value.trim(),
      category: article.querySelector('[data-slide-field="category"]').value.trim(),
      alt: article.querySelector('[data-slide-field="alt"]').value.trim(),
      src: article.querySelector('[data-slide-field="src"]').value.trim()
    }));
  }

  function moveSlide(index, direction) {
    const slides = collectConstructionSlides();
    const next = index + direction;
    if (next < 0 || next >= slides.length) return;
    [slides[index], slides[next]] = [slides[next], slides[index]];
    renderConstructionSlides(slides);
  }

  function removeSlide(index) {
    const slides = collectConstructionSlides();
    slides.splice(index, 1);
    renderConstructionSlides(slides);
  }

  async function uploadMedia(file) {
    const form = new FormData();
    form.append('image', file);
    const response = await api('/api/admin/media', { method: 'POST', body: form });
    return response.media;
  }

  async function loadMediaLibrary() {
    const response = await api('/api/admin/media');
    const container = document.getElementById('media-library');
    container.replaceChildren();
    const media = response.media || [];
    if (!media.length) container.append(emptyState('A biblioteca ainda não tem imagens carregadas.'));
    for (const item of media) {
      const card = document.createElement('article');
      card.className = 'media-card';
      const image = document.createElement('img');
      image.src = item.url;
      image.alt = item.originalName;
      const title = document.createElement('strong');
      title.textContent = item.originalName;
      const detail = document.createElement('small');
      detail.textContent = `${item.byteSizeLabel} · WebP`;
      const footer = document.createElement('footer');
      const state = document.createElement('span');
      state.className = `media-state${item.isReferenced ? '' : ' is-unused'}`;
      state.textContent = item.isReferenced ? 'Em uso' : 'Sem ligação';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'media-delete';
      remove.textContent = item.isReferenced ? 'Em uso' : 'Apagar';
      remove.disabled = item.isReferenced;
      remove.addEventListener('click', async () => {
        if (!window.confirm(`Apagar a imagem “${item.originalName}”?`)) return;
        try {
          await api(`/api/admin/media/${item.id}`, { method: 'DELETE' });
          showToast('Imagem apagada da biblioteca.');
          await loadMediaLibrary();
        } catch (error) { showToast(error.message, true); }
      });
      footer.append(state, remove);
      card.append(image, title, detail, footer);
      container.append(card);
    }
  }

  async function login(event) {
    event.preventDefault();
    loginError.textContent = '';
    const data = Object.fromEntries(new FormData(loginForm).entries());
    try {
      const response = await api('/api/admin/login', { method: 'POST', body: data });
      csrfToken = response.csrfToken;
      await enterBackoffice(response.email);
    } catch (error) { loginError.textContent = error.message; }
  }

  function bindEvents() {
    loginForm.addEventListener('submit', login);
    document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
    document.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => {
      setView(button.dataset.go);
      if (button.dataset.newProject) startNewProject();
    }));
    document.getElementById('new-project-button').addEventListener('click', startNewProject);
    document.getElementById('edit-project-details-button').addEventListener('click', () => {
      setView('complete-projects');
      if (selectedProjectId) selectProject(selectedProjectId);
    });

    document.getElementById('logout-button').addEventListener('click', async () => {
      try { await api('/api/admin/logout', { method: 'POST', body: {} }); }
      catch { /* An expired session is cleared in the browser either way. */ }
      csrfToken = '';
      loginForm.reset();
      showLogin('');
    });

    document.getElementById('main-hero-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        const input = Object.fromEntries(new FormData(event.currentTarget).entries());
        const response = await api('/api/admin/sections/main_hero', { method: 'PUT', body: input });
        sections.main_hero = response.section;
        renderHeroPreview(response.section.imageUrl, response.section.imageAlt);
        setUpdatedAt('main_hero', response.section.updatedAt);
        showToast('Hero principal actualizado.');
      } catch (error) { showToast(error.message, true); }
    });

    document.getElementById('main-hero-upload').addEventListener('change', async (event) => {
      if (!event.currentTarget.files?.[0]) return;
      try {
        const media = await uploadMedia(event.currentTarget.files[0]);
        const form = document.getElementById('main-hero-form');
        form.elements.namedItem('imageUrl').value = media.url;
        renderHeroPreview(media.url, form.elements.namedItem('imageAlt').value);
        showToast('Imagem carregada. Guarde as alterações para publicar.');
      } catch (error) { showToast(error.message, true); }
      event.currentTarget.value = '';
    });

    document.getElementById('construction-hero-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        const input = Object.fromEntries(new FormData(event.currentTarget).entries());
        input.slides = collectConstructionSlides();
        const response = await api('/api/admin/sections/construction_hero', { method: 'PUT', body: input });
        sections.construction_hero = response.section;
        setUpdatedAt('construction_hero', response.section.updatedAt);
        renderDashboard();
        showToast('Secção Construção Fácil actualizada.');
      } catch (error) { showToast(error.message, true); }
    });

    document.getElementById('add-construction-slide').addEventListener('click', () => {
      const slides = collectConstructionSlides();
      if (slides.length >= 12) return showToast('O limite é de 12 slides.', true);
      slides.push({ name: '', category: '', alt: '', src: '' });
      renderConstructionSlides(slides);
    });

    document.getElementById('project-details-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form).entries());
      data.isFeatured = form.elements.namedItem('isFeatured').checked;
      data.sortOrder = Number(data.sortOrder || 0);
      const id = data.id;
      delete data.id;
      try {
        const response = await api(id ? `/api/admin/projects/${id}` : '/api/admin/projects', {
          method: id ? 'PUT' : 'POST', body: data
        });
        selectedProjectId = response.project.id;
        await refreshSelectedProject();
        showToast(id ? 'Projecto actualizado.' : 'Projecto criado.');
      } catch (error) { showToast(error.message, true); }
    });

    document.getElementById('delete-project-button').addEventListener('click', async () => {
      const project = projectById(selectedProjectId);
      if (!project || !window.confirm(`Eliminar “${project.title}” e as ligações às suas imagens?`)) return;
      try {
        await api(`/api/admin/projects/${project.id}`, { method: 'DELETE' });
        selectedProjectId = '';
        await loadAllContent();
        document.getElementById('project-editor').hidden = true;
        document.getElementById('project-editor-empty').hidden = false;
        document.getElementById('project-images-section').hidden = true;
        document.getElementById('gallery-project-empty').hidden = false;
        showToast('Projecto eliminado.');
      } catch (error) { showToast(error.message, true); }
    });

    document.getElementById('add-project-image-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!selectedProjectId) return;
      const form = event.currentTarget;
      const data = new FormData(form);
      try {
        await api(`/api/admin/projects/${selectedProjectId}/images`, { method: 'POST', body: data });
        form.reset();
        await refreshSelectedProject();
        showToast('Imagem adicionada ao projecto.');
      } catch (error) { showToast(error.message, true); }
    });

    document.getElementById('media-library-upload').addEventListener('change', async (event) => {
      if (!event.currentTarget.files?.[0]) return;
      try {
        await uploadMedia(event.currentTarget.files[0]);
        showToast('Imagem carregada para a biblioteca.');
        await loadMediaLibrary();
      } catch (error) { showToast(error.message, true); }
      event.currentTarget.value = '';
    });
  }

  async function initialise() {
    bindEvents();
    try {
      const session = await api('/api/admin/session');
      if (!session.authenticated) return showLogin();
      csrfToken = session.csrfToken;
      await enterBackoffice(session.email);
    } catch (error) {
      showLogin(error.message);
    }
  }

  initialise();
})();
