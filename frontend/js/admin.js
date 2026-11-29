(() => {
    'use strict';

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => [...document.querySelectorAll(sel)];
    const { api } = window.Auth;

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);

    const YT_REGEX = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
    const youtubeId = (url) => (String(url || '').match(YT_REGEX) || [])[1] || null;

    // ==================== Toast ====================
    function toast(message, type = 'success') {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = message;
        $('#toasts').appendChild(el);
        setTimeout(() => el.remove(), type === 'error' ? 6000 : 3500);
    }

    async function withButton(btn, label, fn) {
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = label;
        try {
            await fn();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = original;
        }
    }

    function previewFile(input, previewBox) {
        const file = input.files[0];
        const img = previewBox.querySelector('img');
        if (img.dataset.objectUrl) URL.revokeObjectURL(img.dataset.objectUrl);
        if (!file) { previewBox.hidden = true; return; }
        img.dataset.objectUrl = img.src = URL.createObjectURL(file);
        previewBox.hidden = false;
    }

    function showPreview(previewBox, src) {
        previewBox.querySelector('img').src = src || '';
        previewBox.hidden = !src;
    }

    // ==================== Sessão ====================
    const session = window.Auth.get();
    $('#who').textContent = session?.user?.username ? `Olá, ${session.user.username}` : '';
    $('#accUser').value = session?.user?.username || '';
    $('#logoutBtn').addEventListener('click', () => {
        window.Auth.clear();
        window.location.replace('login.html');
    });
    // Confere se o token ainda vale (redireciona para o login se não)
    api('/api/auth/me').catch(() => {});

    // ==================== Abas ====================
    const loaders = {};
    function switchTab(name) {
        $$('.tab-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
        $$('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== `tab-${name}`; });
        loaders[name]?.();
        try { sessionStorage.setItem('adminTab', name); } catch { /* ignore */ }
    }
    $$('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    // ==================== GALERIA ====================
    const gForm = $('#galleryForm');
    let galleryItems = [];
    let editingGallery = null;

    function toggleGalleryType() {
        const isImage = $('#galleryType').value === 'image';
        $('#imageGroup').hidden = !isImage;
        $('#videoGroup').hidden = isImage;
        $('#galleryUrl').required = !isImage;
    }

    function updateVideoPreview() {
        const id = youtubeId($('#galleryUrl').value);
        showPreview($('#videoPreview'), id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '');
    }

    function resetGalleryForm() {
        editingGallery = null;
        gForm.reset();
        $('#galleryActive').checked = true;
        $('#galleryPreview').hidden = true;
        $('#videoPreview').hidden = true;
        $('#galleryFormTitle').textContent = 'Adicionar à galeria';
        $('#galleryEditBadge').hidden = true;
        $('#gallerySubmit').textContent = 'Adicionar';
        $('#galleryCancel').hidden = true;
        $('#galleryFileHint').textContent = 'JPG, PNG, GIF ou WEBP até 10 MB.';
        toggleGalleryType();
        renderGallery();
    }

    function editGallery(id) {
        const item = galleryItems.find((i) => i.id === id);
        if (!item) return;
        editingGallery = item;
        $('#galleryType').value = item.type;
        $('#galleryTitle').value = item.title;
        $('#galleryDesc').value = item.description || '';
        $('#galleryOrder').value = item.order_num ?? 0;
        $('#galleryActive').checked = !!item.active;
        $('#galleryFile').value = '';
        $('#galleryUrl').value = item.type === 'video' ? item.url : '';
        toggleGalleryType();
        if (item.type === 'image') showPreview($('#galleryPreview'), item.url);
        else updateVideoPreview();
        $('#galleryFileHint').textContent = 'Deixe vazio para manter a foto atual.';
        $('#galleryFormTitle').textContent = 'Editar item';
        $('#galleryEditBadge').hidden = false;
        $('#gallerySubmit').textContent = 'Salvar alterações';
        $('#galleryCancel').hidden = false;
        renderGallery();
        $('#galleryTitle').focus();
        if (window.innerWidth < 860) gForm.scrollIntoView({ behavior: 'smooth' });
    }

    function renderGallery() {
        const list = $('#galleryList');
        $('#galleryCount').textContent = galleryItems.length ? `${galleryItems.length} ${galleryItems.length === 1 ? 'item' : 'itens'}` : '';
        if (!galleryItems.length) {
            list.innerHTML = '<p class="empty">Nenhum item ainda. Adicione a primeira foto ou vídeo ao lado.</p>';
            return;
        }
        list.innerHTML = galleryItems.map((item) => {
            const ytId = item.type === 'video' ? youtubeId(item.url) : null;
            const thumb = item.type === 'image'
                ? `<img src="${escapeHtml(item.url)}" alt="" loading="lazy">`
                : ytId ? `<img src="https://i.ytimg.com/vi/${ytId}/default.jpg" alt="" loading="lazy"><span class="yt-badge">YT</span>` : '🎥';
            return `
                <div class="item-card ${item.active ? '' : 'inactive'} ${editingGallery?.id === item.id ? 'editing' : ''}">
                    <div class="item-thumb">${thumb}</div>
                    <div class="item-info">
                        <h3 title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
                        <div class="item-meta">
                            <span>${item.type === 'image' ? 'Foto' : 'Vídeo'}</span>
                            <span>Ordem ${item.order_num ?? 0}</span>
                            <span class="badge ${item.active ? 'on' : 'off'}">${item.active ? 'Visível' : 'Oculto'}</span>
                        </div>
                    </div>
                    <div class="item-actions">
                        <button class="btn btn-ghost btn-sm" data-action="toggle" data-id="${item.id}">${item.active ? 'Ocultar' : 'Mostrar'}</button>
                        <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${item.id}">Editar</button>
                        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${item.id}">Excluir</button>
                    </div>
                </div>`;
        }).join('');
    }

    async function loadGallery() {
        try {
            galleryItems = await api('/api/gallery/admin');
            renderGallery();
        } catch (err) {
            $('#galleryList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    }
    loaders.gallery = loadGallery;

    $('#galleryType').addEventListener('change', toggleGalleryType);
    $('#galleryUrl').addEventListener('input', updateVideoPreview);
    $('#galleryFile').addEventListener('change', (e) => previewFile(e.target, $('#galleryPreview')));
    $('#galleryCancel').addEventListener('click', resetGalleryForm);

    gForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = $('#galleryType').value;
        const file = $('#galleryFile').files[0];

        if (type === 'image' && !file && !(editingGallery && editingGallery.type === 'image')) {
            toast('Escolha uma foto', 'error');
            return;
        }
        if (type === 'video' && !youtubeId($('#galleryUrl').value)) {
            toast('Cole um link válido do YouTube', 'error');
            return;
        }

        const fd = new FormData();
        fd.append('type', type);
        fd.append('title', $('#galleryTitle').value);
        fd.append('description', $('#galleryDesc').value);
        fd.append('order', $('#galleryOrder').value || '0');
        fd.append('active', $('#galleryActive').checked ? '1' : '0');
        if (type === 'image' && file) fd.append('image', file);
        if (type === 'video') fd.append('url', $('#galleryUrl').value);

        withButton($('#gallerySubmit'), 'Salvando...', async () => {
            if (editingGallery) {
                await api(`/api/gallery/${editingGallery.id}`, { method: 'PUT', body: fd });
                toast('Item atualizado!');
            } else {
                await api('/api/gallery', { method: 'POST', body: fd });
                toast('Item adicionado à galeria!');
            }
            resetGalleryForm();
            await loadGallery();
        });
    });

    $('#galleryList').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const item = galleryItems.find((i) => i.id === id);
        if (!item) return;

        if (btn.dataset.action === 'edit') return editGallery(id);
        if (btn.dataset.action === 'toggle') {
            return withButton(btn, '...', async () => {
                await api(`/api/gallery/${id}`, { method: 'PUT', body: { active: item.active ? 0 : 1 } });
                toast(item.active ? 'Item ocultado do site' : 'Item visível no site');
                await loadGallery();
            });
        }
        if (btn.dataset.action === 'delete') {
            if (!confirm(`Excluir "${item.title}"? Isso não pode ser desfeito.`)) return;
            return withButton(btn, '...', async () => {
                await api(`/api/gallery/${id}`, { method: 'DELETE' });
                toast('Item excluído');
                if (editingGallery?.id === id) resetGalleryForm();
                await loadGallery();
            });
        }
    });

    // ==================== PATROCINADORES ====================
    const sForm = $('#sponsorForm');
    let sponsors = [];
    let editingSponsor = null;

    function resetSponsorForm() {
        editingSponsor = null;
        sForm.reset();
        $('#sponsorActive').checked = true;
        $('#sponsorPreview').hidden = true;
        $('#removeLogoWrap').hidden = true;
        $('#sponsorFormTitle').textContent = 'Adicionar patrocinador';
        $('#sponsorEditBadge').hidden = true;
        $('#sponsorSubmit').textContent = 'Adicionar';
        $('#sponsorCancel').hidden = true;
        renderSponsors();
    }

    function editSponsor(id) {
        const s = sponsors.find((x) => x.id === id);
        if (!s) return;
        editingSponsor = s;
        $('#sponsorName').value = s.name;
        $('#sponsorLink').value = s.link || '';
        $('#sponsorOrder').value = s.order_num ?? 0;
        $('#sponsorActive').checked = !!s.active;
        $('#sponsorLogo').value = '';
        $('#sponsorRemoveLogo').checked = false;
        showPreview($('#sponsorPreview'), s.logoUrl);
        $('#removeLogoWrap').hidden = !s.logoUrl;
        $('#sponsorFormTitle').textContent = 'Editar patrocinador';
        $('#sponsorEditBadge').hidden = false;
        $('#sponsorSubmit').textContent = 'Salvar alterações';
        $('#sponsorCancel').hidden = false;
        renderSponsors();
        $('#sponsorName').focus();
        if (window.innerWidth < 860) sForm.scrollIntoView({ behavior: 'smooth' });
    }

    function renderSponsors() {
        const list = $('#sponsorList');
        $('#sponsorCount').textContent = sponsors.length ? `${sponsors.length}` : '';
        if (!sponsors.length) {
            list.innerHTML = '<p class="empty">Nenhum patrocinador cadastrado. Enquanto isso, o site mostra a PragSense como padrão.</p>';
            return;
        }
        list.innerHTML = sponsors.map((s) => `
            <div class="item-card ${s.active ? '' : 'inactive'} ${editingSponsor?.id === s.id ? 'editing' : ''}">
                <div class="item-thumb contain">${s.logoUrl ? `<img src="${escapeHtml(s.logoUrl)}" alt="" loading="lazy">` : '🏷️'}</div>
                <div class="item-info">
                    <h3 title="${escapeHtml(s.name)}">${escapeHtml(s.name)}</h3>
                    <div class="item-meta">
                        ${s.link ? `<a href="${escapeHtml(s.link)}" target="_blank" rel="noopener">${escapeHtml(s.link)}</a>` : '<span>Sem link</span>'}
                        <span>Ordem ${s.order_num ?? 0}</span>
                        <span class="badge ${s.active ? 'on' : 'off'}">${s.active ? 'Visível' : 'Oculto'}</span>
                    </div>
                </div>
                <div class="item-actions">
                    <button class="btn btn-ghost btn-sm" data-action="toggle" data-id="${s.id}">${s.active ? 'Ocultar' : 'Mostrar'}</button>
                    <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${s.id}">Editar</button>
                    <button class="btn btn-danger btn-sm" data-action="delete" data-id="${s.id}">Excluir</button>
                </div>
            </div>`).join('');
    }

    async function loadSponsors() {
        try {
            sponsors = await api('/api/sponsors/admin');
            renderSponsors();
        } catch (err) {
            $('#sponsorList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    }
    loaders.sponsors = loadSponsors;

    $('#sponsorLogo').addEventListener('change', (e) => {
        previewFile(e.target, $('#sponsorPreview'));
        if (e.target.files[0]) $('#sponsorRemoveLogo').checked = false;
        else if (editingSponsor) showPreview($('#sponsorPreview'), editingSponsor.logoUrl);
    });
    $('#sponsorCancel').addEventListener('click', resetSponsorForm);

    sForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('name', $('#sponsorName').value);
        fd.append('link', $('#sponsorLink').value.trim());
        fd.append('order', $('#sponsorOrder').value || '0');
        fd.append('active', $('#sponsorActive').checked ? '1' : '0');
        const file = $('#sponsorLogo').files[0];
        if (file) fd.append('logo', file);
        else if ($('#sponsorRemoveLogo').checked) fd.append('removeLogo', '1');

        withButton($('#sponsorSubmit'), 'Salvando...', async () => {
            if (editingSponsor) {
                await api(`/api/sponsors/${editingSponsor.id}`, { method: 'PUT', body: fd });
                toast('Patrocinador atualizado!');
            } else {
                await api('/api/sponsors', { method: 'POST', body: fd });
                toast('Patrocinador adicionado!');
            }
            resetSponsorForm();
            await loadSponsors();
        });
    });

    $('#sponsorList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const s = sponsors.find((x) => x.id === id);
        if (!s) return;

        if (btn.dataset.action === 'edit') return editSponsor(id);
        if (btn.dataset.action === 'toggle') {
            return withButton(btn, '...', async () => {
                await api(`/api/sponsors/${id}`, { method: 'PUT', body: { active: s.active ? 0 : 1 } });
                toast(s.active ? 'Patrocinador ocultado' : 'Patrocinador visível');
                await loadSponsors();
            });
        }
        if (btn.dataset.action === 'delete') {
            if (!confirm(`Excluir o patrocinador "${s.name}"?`)) return;
            return withButton(btn, '...', async () => {
                await api(`/api/sponsors/${id}`, { method: 'DELETE' });
                toast('Patrocinador excluído');
                if (editingSponsor?.id === id) resetSponsorForm();
                await loadSponsors();
            });
        }
    });

    // ==================== HORÁRIOS ====================
    const MOD_NAMES = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
    const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
    const cForm = $('#classForm');
    let classes = [];
    let teachers = [];
    let editingClass = null;

    async function loadTeachersForSelect() {
        try {
            teachers = await api('/api/admin/users?role=professor');
        } catch { teachers = []; }
        const sel = $('#clsProfessor');
        const current = sel.value;
        sel.innerHTML = '<option value="">— Sem professor definido —</option>' +
            teachers.filter((t) => t.active).map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
        sel.value = current;
    }

    function resetClassForm() {
        editingClass = null;
        cForm.reset();
        $('#clsStart').value = '19:00';
        $('#clsEnd').value = '20:30';
        $('#clsActive').checked = true;
        $('#classFormTitle').textContent = 'Nova aula';
        $('#classEditBadge').hidden = true;
        $('#classSubmit').textContent = 'Adicionar aula';
        $('#classCancel').hidden = true;
        renderClasses();
    }

    function editClass(id) {
        const c = classes.find((x) => x.id === id);
        if (!c) return;
        editingClass = c;
        $('#clsModality').value = c.modality;
        $('#clsWeekday').value = String(c.weekday);
        $('#clsStart').value = c.start_time;
        $('#clsEnd').value = c.end_time;
        $('#clsProfessor').value = c.professor_id ? String(c.professor_id) : '';
        $('#clsCapacity').value = c.capacity || '';
        $('#clsActive').checked = !!c.active;
        $('#classFormTitle').textContent = 'Editar aula';
        $('#classEditBadge').hidden = false;
        $('#classSubmit').textContent = 'Salvar alterações';
        $('#classCancel').hidden = false;
        renderClasses();
        if (window.innerWidth < 860) cForm.scrollIntoView({ behavior: 'smooth' });
    }

    function renderClasses() {
        const list = $('#classList');
        $('#classCount').textContent = classes.length ? `${classes.filter((c) => c.active).length} aulas ativas por semana` : '';
        if (!classes.length) {
            list.innerHTML = '<p class="empty">Nenhuma aula cadastrada.</p>';
            return;
        }
        list.innerHTML = DAY_ORDER.filter((d) => classes.some((c) => c.weekday === d)).map((d) => `
            <div class="week-group">
                <h3>${DAY_NAMES[d]}</h3>
                <div class="item-list">
                ${classes.filter((c) => c.weekday === d).map((c) => `
                    <div class="item-card ${c.active ? '' : 'inactive'} ${editingClass?.id === c.id ? 'editing' : ''}">
                        <div class="class-pill mod-${c.modality}">${c.start_time}<small>${c.end_time}</small></div>
                        <div class="item-info">
                            <h3>${MOD_NAMES[c.modality] || c.modality}</h3>
                            <div class="item-meta">
                                <span>${c.professor_name ? escapeHtml(c.professor_name) : 'Sem professor'}</span>
                                <span>${c.capacity ? `${c.capacity} vagas` : 'Sem limite'}</span>
                                ${c.active ? '' : '<span class="badge off">Inativa</span>'}
                            </div>
                        </div>
                        <div class="item-actions">
                            <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${c.id}">Editar</button>
                            <button class="btn btn-danger btn-sm" data-action="delete" data-id="${c.id}">Excluir</button>
                        </div>
                    </div>`).join('')}
                </div>
            </div>`).join('');
    }

    async function loadClasses() {
        await loadTeachersForSelect();
        try {
            classes = await api('/api/admin/classes');
            renderClasses();
        } catch (err) {
            $('#classList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    }
    loaders.classes = loadClasses;

    $('#classCancel').addEventListener('click', resetClassForm);
    cForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = {
            modality: $('#clsModality').value,
            weekday: Number($('#clsWeekday').value),
            start_time: $('#clsStart').value,
            end_time: $('#clsEnd').value,
            professor_id: $('#clsProfessor').value || null,
            capacity: $('#clsCapacity').value || null,
            active: $('#clsActive').checked ? 1 : 0,
        };
        withButton($('#classSubmit'), 'Salvando...', async () => {
            if (editingClass) {
                await api(`/api/admin/classes/${editingClass.id}`, { method: 'PUT', body });
                toast('Aula atualizada! A grade do site já mudou.');
            } else {
                await api('/api/admin/classes', { method: 'POST', body });
                toast('Aula adicionada à grade!');
            }
            resetClassForm();
            await loadClasses();
        });
    });

    $('#classList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const c = classes.find((x) => x.id === id);
        if (!c) return;
        if (btn.dataset.action === 'edit') return editClass(id);
        if (btn.dataset.action === 'delete') {
            if (!confirm(`Excluir ${MOD_NAMES[c.modality]} de ${DAY_NAMES[c.weekday]} às ${c.start_time}? O histórico de presença dessa aula também será apagado.`)) return;
            withButton(btn, '...', async () => {
                await api(`/api/admin/classes/${id}`, { method: 'DELETE' });
                toast('Aula excluída');
                if (editingClass?.id === id) resetClassForm();
                await loadClasses();
            });
        }
    });

    // ==================== PROFESSORES ====================
    const tForm = $('#teacherForm');
    let editingTeacher = null;

    const maskPhone = (v) => {
        const d = v.replace(/\D/g, '').slice(0, 11);
        if (d.length > 7) return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
        if (d.length > 2) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
        return d;
    };
    $('#tPhone').addEventListener('input', (e) => { e.target.value = maskPhone(e.target.value); });
    $('#tPhoto').addEventListener('change', (e) => {
        previewFile(e.target, $('#tPreview'));
        if (!e.target.files[0] && editingTeacher) showPreview($('#tPreview'), editingTeacher.photo_url);
    });

    function resetTeacherForm() {
        editingTeacher = null;
        tForm.reset();
        $('#tShow').checked = true;
        $('#tActive').checked = true;
        $('#tPreview').hidden = true;
        $('#tPassword').required = true;
        $('#tPasswordLabel').textContent = 'Senha inicial';
        $('#tPassword').placeholder = 'mín. 6 caracteres';
        $('#teacherFormTitle').textContent = 'Novo professor';
        $('#teacherEditBadge').hidden = true;
        $('#teacherSubmit').textContent = 'Adicionar professor';
        $('#teacherCancel').hidden = true;
        renderTeachers();
    }

    function editTeacher(id) {
        const t = teachers.find((x) => x.id === id);
        if (!t) return;
        editingTeacher = t;
        $('#tName').value = t.name || '';
        $('#tPhone').value = maskPhone(t.phone || '');
        $('#tPassword').value = '';
        $('#tPassword').required = false;
        $('#tPasswordLabel').textContent = 'Nova senha';
        $('#tPassword').placeholder = 'deixe vazio para manter';
        $('#tBelt').value = t.belt || '';
        $('#tBio').value = t.bio || '';
        const mods = String(t.modalities || '').split(',');
        $$('#tMods input').forEach((i) => { i.checked = mods.includes(i.value); });
        $('#tShow').checked = !!t.show_on_site;
        $('#tActive').checked = !!t.active;
        $('#tPhoto').value = '';
        showPreview($('#tPreview'), t.photo_url);
        $('#teacherFormTitle').textContent = 'Editar professor';
        $('#teacherEditBadge').hidden = false;
        $('#teacherSubmit').textContent = 'Salvar alterações';
        $('#teacherCancel').hidden = false;
        renderTeachers();
        if (window.innerWidth < 860) tForm.scrollIntoView({ behavior: 'smooth' });
    }

    function renderTeachers() {
        const list = $('#teacherList');
        $('#teacherCount').textContent = teachers.length ? `${teachers.length}` : '';
        if (!teachers.length) {
            list.innerHTML = '<p class="empty">Nenhum professor cadastrado. Cadastre ao lado para ele fazer a chamada pelo app e aparecer no site.</p>';
            return;
        }
        list.innerHTML = teachers.map((t) => `
            <div class="item-card ${t.active ? '' : 'inactive'} ${editingTeacher?.id === t.id ? 'editing' : ''}">
                <div class="item-thumb round">${t.photo_url ? `<img src="${escapeHtml(t.photo_url)}" alt="">` : escapeHtml(initialsOf(t.name))}</div>
                <div class="item-info">
                    <h3>${escapeHtml(t.name)}</h3>
                    <div class="item-meta">
                        <span>${escapeHtml(t.belt || 'Sem graduação')}</span>
                        <span>${String(t.modalities || '').split(',').filter(Boolean).map((m) => MOD_NAMES[m]).join(' · ') || '—'}</span>
                        <span class="badge ${t.show_on_site ? 'on' : ''}">${t.show_on_site ? 'No site' : 'Fora do site'}</span>
                        ${t.active ? '' : '<span class="badge off">Inativo</span>'}
                    </div>
                </div>
                <div class="item-actions">
                    <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${t.id}">Editar</button>
                    <button class="btn btn-danger btn-sm" data-action="delete" data-id="${t.id}">Excluir</button>
                </div>
            </div>`).join('');
    }

    async function loadTeachers() {
        try {
            teachers = await api('/api/admin/users?role=professor');
            renderTeachers();
        } catch (err) {
            $('#teacherList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    }
    loaders.teachers = loadTeachers;
    $('#teacherCancel').addEventListener('click', resetTeacherForm);

    tForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('role', 'professor');
        fd.append('name', $('#tName').value);
        fd.append('phone', $('#tPhone').value);
        if ($('#tPassword').value) fd.append('password', $('#tPassword').value);
        fd.append('belt', $('#tBelt').value);
        fd.append('bio', $('#tBio').value);
        fd.append('modalities', $$('#tMods input:checked').map((i) => i.value).join(','));
        fd.append('show_on_site', $('#tShow').checked ? '1' : '0');
        fd.append('active', $('#tActive').checked ? '1' : '0');
        if ($('#tPhoto').files[0]) fd.append('photo', $('#tPhoto').files[0]);

        withButton($('#teacherSubmit'), 'Salvando...', async () => {
            if (editingTeacher) {
                await api(`/api/admin/users/${editingTeacher.id}`, { method: 'PUT', body: fd });
                toast('Professor atualizado!');
            } else {
                await api('/api/admin/users', { method: 'POST', body: fd });
                toast('Professor cadastrado! Ele já pode entrar em /app.');
            }
            resetTeacherForm();
            await loadTeachers();
        });
    });

    $('#teacherList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const t = teachers.find((x) => x.id === id);
        if (!t) return;
        if (btn.dataset.action === 'edit') return editTeacher(id);
        if (btn.dataset.action === 'delete') {
            if (!confirm(`Excluir ${t.name}? As aulas dele ficam sem professor definido.`)) return;
            withButton(btn, '...', async () => {
                await api(`/api/admin/users/${id}`, { method: 'DELETE' });
                toast('Professor excluído');
                if (editingTeacher?.id === id) resetTeacherForm();
                await loadTeachers();
            });
        }
    });

    function initialsOf(name) {
        return String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    }

    // ==================== ALUNOS ====================
    let students = [];

    function renderStudents() {
        const q = $('#studentSearch').value.trim().toLowerCase();
        const digits = q.replace(/\D/g, '');
        const rows = students.filter((s) => !q || String(s.name).toLowerCase().includes(q) || (digits && String(s.phone).includes(digits)));
        $('#studentCount').textContent = `${students.filter((s) => s.active).length} ativos · ${students.length} no total`;
        const list = $('#studentList');
        if (!rows.length) {
            list.innerHTML = `<p class="empty">${students.length ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda. Divulgue o link /app para a turma!'}</p>`;
            return;
        }
        list.innerHTML = rows.map((s) => `
            <div class="item-card ${s.active ? '' : 'inactive'}">
                <div class="item-thumb round">${escapeHtml(initialsOf(s.name))}</div>
                <div class="item-info">
                    <h3>${escapeHtml(s.name)}</h3>
                    <div class="item-meta">
                        <a href="https://wa.me/55${escapeHtml(s.phone)}" target="_blank" rel="noopener">${escapeHtml(formatPhone(s.phone))}</a>
                        <span>${String(s.modalities || '').split(',').filter(Boolean).map((m) => MOD_NAMES[m]).join(' · ') || 'Sem modalidade'}</span>
                        <span>${s.presences} presença${s.presences === 1 ? '' : 's'}${s.last_present ? ` · último ${s.last_present.split('-').reverse().slice(0, 2).join('/')}` : ''}</span>
                        ${s.active ? '' : '<span class="badge off">Desativado</span>'}
                    </div>
                </div>
                <div class="item-actions">
                    <button class="btn btn-ghost btn-sm" data-action="password" data-id="${s.id}">Nova senha</button>
                    <button class="btn btn-ghost btn-sm" data-action="toggle" data-id="${s.id}">${s.active ? 'Desativar' : 'Reativar'}</button>
                    <button class="btn btn-danger btn-sm" data-action="delete" data-id="${s.id}">Excluir</button>
                </div>
            </div>`).join('');
    }

    async function loadStudents() {
        try {
            students = await api('/api/admin/users?role=aluno');
            renderStudents();
        } catch (err) {
            $('#studentList').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    }
    loaders.students = loadStudents;
    $('#studentSearch').addEventListener('input', renderStudents);

    $('#studentList').addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const s = students.find((x) => x.id === id);
        if (!s) return;

        if (btn.dataset.action === 'password') {
            const pw = prompt(`Nova senha para ${s.name} (mín. 6 caracteres):`);
            if (!pw) return;
            return withButton(btn, '...', async () => {
                await api(`/api/admin/users/${id}`, { method: 'PUT', body: { password: pw } });
                toast(`Senha de ${s.name.split(' ')[0]} redefinida. Avise o aluno!`);
            });
        }
        if (btn.dataset.action === 'toggle') {
            return withButton(btn, '...', async () => {
                await api(`/api/admin/users/${id}`, { method: 'PUT', body: { active: s.active ? 0 : 1 } });
                toast(s.active ? 'Aluno desativado (não consegue mais entrar)' : 'Aluno reativado');
                await loadStudents();
            });
        }
        if (btn.dataset.action === 'delete') {
            if (!confirm(`Excluir a conta de ${s.name}? O histórico de presenças dele será apagado.`)) return;
            return withButton(btn, '...', async () => {
                await api(`/api/admin/users/${id}`, { method: 'DELETE' });
                toast('Conta excluída');
                await loadStudents();
            });
        }
    });

    // ==================== QR CODE ====================
    let qrFixed = null;
    const appUrl = (code) => new URL(`app/?qr=${encodeURIComponent(code)}`, location.href.split(/[?#]/)[0]).href;
    function qrSvg(text) {
        const qr = window.qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        return qr.createSvgTag({ cellSize: 10, margin: 2, scalable: true });
    }
    function drawQrFixed() {
        const url = appUrl(qrFixed.code);
        $('#qrFixed').innerHTML = `<div class="qr-img">${qrSvg(url)}</div>
            <p class="hint">Versão ${escapeHtml(qrFixed.version)} · abre <code>${escapeHtml(url.replace(/\?.*/, ''))}</code></p>`;
        ['#qrPrint', '#qrDownload', '#qrRegen'].forEach((s) => { $(s).disabled = false; });
    }
    loaders.qr = async () => {
        try {
            qrFixed = await api('/api/admin/qr-fixed');
            drawQrFixed();
        } catch (err) {
            $('#qrFixed').innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
        }
    };
    $('#qrRegen').addEventListener('click', (e) => {
        if (!confirm('Gerar um novo QR? O cartaz impresso para de funcionar e você precisa imprimir o novo.')) return;
        withButton(e.target, 'Gerando...', async () => {
            qrFixed = await api('/api/admin/qr-fixed/regenerate', { method: 'POST' });
            drawQrFixed();
            toast('Novo QR gerado. Imprima e troque o cartaz!');
        });
    });
    $('#qrDownload').addEventListener('click', () => {
        const blob = new Blob([qrSvg(appUrl(qrFixed.code)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')], { type: 'image/svg+xml' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `qr-presenca-mais-team-v${qrFixed.version}.svg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $('#qrPrint').addEventListener('click', () => {
        const w = window.open('', '_blank');
        if (!w) { toast('Libere pop-ups para imprimir o cartaz', 'error'); return; }
        const logo = new URL('img/logo.png', location.href).href;
        w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>QR de presença - Mais Team</title>
            <style>
                @page { size: A4; margin: 14mm; }
                * { box-sizing: border-box; margin: 0; }
                body { font-family: Arial, Helvetica, sans-serif; color: #111; text-align: center; }
                .poster { border: 6px solid #E3121B; border-radius: 28px; padding: 28px 30px 34px; }
                img { width: 120px; height: 120px; border-radius: 50%; }
                h1 { font-size: 46px; line-height: 1; margin: 14px 0 6px; text-transform: uppercase; letter-spacing: 1px; }
                h1 span { color: #E3121B; }
                .sub { font-size: 20px; color: #444; margin-bottom: 18px; }
                .qr { width: 118mm; height: 118mm; margin: 0 auto; }
                .qr svg { width: 100%; height: 100%; }
                ol { text-align: left; display: inline-block; font-size: 19px; margin: 18px auto 0; padding-left: 26px; line-height: 1.6; }
                .foot { margin-top: 16px; font-size: 13px; color: #777; }
            </style></head><body><div class="poster">
            <img src="${logo}" alt="">
            <h1>Marque sua <span>presença</span></h1>
            <p class="sub">Escaneie ao chegar no treino</p>
            <div class="qr">${qrSvg(appUrl(qrFixed.code))}</div>
            <ol><li>Abra o app <b>Mais Team</b> e toque em <b>Escanear QR</b></li>
                <li>Ou aponte a câmera do celular para o código</li>
                <li>Pronto: presença confirmada ✓</li></ol>
            <p class="foot">Não tem conta? Crie na hora pelo mesmo link. · v${escapeHtml(qrFixed.version)}</p>
            </div><script>window.onload = () => setTimeout(() => window.print(), 300);<\/script></body></html>`);
        w.document.close();
    });

    // ==================== CONFIGURAÇÕES ====================
    const setForm = $('#settingsForm');
    const SETTINGS_FIELDS = { whatsapp: '#setWhatsapp', address: '#setAddress', mapsQuery: '#setMaps', instagram: '#setInstagram', facebook: '#setFacebook', youtube: '#setYoutube' };

    function formatPhone(digits) {
        const d = String(digits || '').replace(/^55/, '');
        if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
        if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
        return d;
    }

    function fillSettings(s) {
        for (const [key, sel] of Object.entries(SETTINGS_FIELDS)) {
            $(sel).value = key === 'whatsapp' ? formatPhone(s[key]) : (s[key] || '');
        }
    }

    loaders.settings = async () => {
        try {
            fillSettings(await api('/api/settings'));
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    setForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = {};
        for (const [key, sel] of Object.entries(SETTINGS_FIELDS)) body[key] = $(sel).value.trim();
        withButton(setForm.querySelector('[type=submit]'), 'Salvando...', async () => {
            fillSettings(await api('/api/settings', { method: 'PUT', body }));
            toast('Configurações salvas! Já aparecem no site.');
        });
    });

    // ==================== CONTA ====================
    const pwForm = $('#passwordForm');
    pwForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newPassword = $('#newPassword').value;
        if (newPassword !== $('#confirmPassword').value) {
            toast('As senhas novas não conferem', 'error');
            return;
        }
        withButton(pwForm.querySelector('[type=submit]'), 'Salvando...', async () => {
            await api('/api/auth/password', {
                method: 'PUT',
                body: { currentPassword: $('#currentPassword').value, newPassword },
            });
            pwForm.reset();
            $('#accUser').value = session?.user?.username || '';
            toast('Senha alterada!');
        });
    });

    // ==================== Início ====================
    let initial = 'classes';
    try { initial = sessionStorage.getItem('adminTab') || 'classes'; } catch { /* ignore */ }
    if (!$(`#tab-${initial}`)) initial = 'classes';
    toggleGalleryType();
    switchTab(initial);
})();
