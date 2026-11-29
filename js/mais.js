(() => {
    'use strict';

    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const safeUrl = (u) => {
        try {
            const url = new URL(u, location.href);
            return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
        } catch { return ''; }
    };
    const getJSON = async (path) => {
        const r = await fetch(path);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
    };

    const TZ = 'America/Sao_Paulo';
    const MOD = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
    const MOD_COLOR = { muay: 'var(--muay)', kids: 'var(--kids)', fem: 'var(--fem)', spar: 'var(--spar)' };
    const DAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const DAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const ORDER = [1, 2, 3, 4, 5, 6, 0]; // semana começando na segunda

    // grade usada se a API não responder (mesma grade inicial do servidor)
    const FALLBACK = [];
    [['07:00', '08:00', ['muay', 'muay', 'muay', 'muay', 'muay']], ['17:30', '18:30', ['kids', 'fem', 'kids', 'fem', 'kids']], ['19:00', '20:30', ['muay', 'muay', 'muay', 'muay', 'spar']]]
        .forEach(([s, e, mods]) => mods.forEach((m, i) => FALLBACK.push({ modality: m, weekday: i + 1, start_time: s, end_time: e })));

    const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const hShort = (t) => (t.endsWith(':00') ? `${t.slice(0, 2)}h` : t.replace(':', 'h'));
    function nowHere() {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
            .formatToParts(new Date()).map((x) => [x.type, x.value]));
        return { wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
    }

    // ==================== cabeçalho e menu ====================
    const header = $('#header');
    const nav = $('#nav');
    const menuBtn = $('#menuBtn');
    const setMenu = (open) => {
        nav.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    };
    menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // link ativo no menu
    const sections = $$('main section[id]');
    if ('IntersectionObserver' in window) {
        const navObs = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
                if (!en.isIntersecting) return;
                $$('a', nav).forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${en.target.id}`));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sections.forEach((s) => navObs.observe(s));
    }

    // revelar ao rolar
    const revealObs = 'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); }
        }), { threshold: 0.12 })
        : null;
    const observeReveal = (scope = document) => $$('.reveal:not(.in)', scope).forEach((el) => (revealObs ? revealObs.observe(el) : el.classList.add('in')));
    observeReveal();

    $('#year').textContent = new Date().getFullYear();

    // ==================== configurações (WhatsApp, endereço, redes) ====================
    let settings = {};
    const waUrl = (text) => (settings.whatsapp ? `https://wa.me/55${settings.whatsapp}?text=${encodeURIComponent(text)}` : null);

    function applySettings() {
        $$('[data-wa]').forEach((el) => {
            const url = waUrl(el.dataset.wa);
            if (url) { el.href = url; el.target = '_blank'; el.rel = 'noopener'; }
        });
        $('#waFloat').hidden = !settings.whatsapp;
        if (settings.whatsapp) {
            const d = settings.whatsapp;
            $('#waRow').hidden = false;
            $('#waLink').href = waUrl('Olá! Vim pelo site da Mais Team.');
            $('#waLink').textContent = d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d;
        }
        if (settings.address) $$('[data-setting="address"]').forEach((el) => { el.textContent = settings.address; });
        const q = settings.mapsQuery || settings.address;
        if (q) $('#map').src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
        $$('[data-social]').forEach((a) => {
            const url = safeUrl(settings[a.dataset.social] || '');
            a.hidden = !url;
            if (url) a.href = url;
        });
    }
    getJSON('/api/settings').then((s) => { settings = s || {}; applySettings(); }).catch(() => {});

    // formulário -> WhatsApp
    const phone = $('#fPhone');
    phone.addEventListener('input', () => {
        const d = phone.value.replace(/\D/g, '').slice(0, 11);
        phone.value = d.length > 7 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
    });
    $('#waForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const note = $('#formNote');
        const name = $('#fName');
        const okName = name.value.trim().length >= 2;
        const okPhone = phone.value.replace(/\D/g, '').length >= 10;
        name.classList.toggle('invalid', !okName);
        phone.classList.toggle('invalid', !okPhone);
        if (!okName || !okPhone) { note.textContent = 'Preencha nome e celular com DDD.'; note.className = 'form-note err'; return; }
        const turma = $('input[name="turma"]:checked')?.value || 'Ainda não sei';
        const msg = $('#fMsg').value.trim();
        const text = `Olá! Quero agendar minha aula experimental na Mais Team.\n\nNome: ${name.value.trim()}\nCelular: ${phone.value}\nTurma: ${turma}${msg ? `\n\n${msg}` : ''}`;
        const url = waUrl(text);
        if (!url) { note.textContent = 'O WhatsApp da academia ainda não foi cadastrado no painel.'; note.className = 'form-note err'; return; }
        note.textContent = 'Abrindo o WhatsApp...';
        note.className = 'form-note';
        window.open(url, '_blank', 'noopener');
    });

    // ==================== grade (fight card) ====================
    let classes = [];
    let selectedDay = null;

    function whenText(mod) {
        const mine = classes.filter((c) => c.modality === mod);
        if (!mine.length) return '';
        const byTime = {};
        mine.forEach((c) => { (byTime[c.start_time] ||= new Set()).add(c.weekday); });
        return Object.entries(byTime).sort(([a], [b]) => toMin(a) - toMin(b)).map(([t, set]) => {
            const days = ORDER.filter((d) => set.has(d));
            const idx = days.map((d) => ORDER.indexOf(d));
            const consecutive = days.length >= 3 && idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
            const label = consecutive ? `${DAY[days[0]]} a ${DAY[days[days.length - 1]]}` : days.map((d) => DAY[d]).join(' · ');
            return `${label} ${hShort(t)}`;
        }).join('  |  ');
    }

    function renderDays() {
        const t = nowHere();
        const days = ORDER.filter((d) => classes.some((c) => c.weekday === d));
        if (selectedDay === null || !days.includes(selectedDay)) {
            // hoje, se tiver aula; senão o próximo dia com aula
            selectedDay = days.includes(t.wd) ? t.wd : (ORDER.slice(ORDER.indexOf(t.wd)).concat(ORDER).find((d) => days.includes(d)) ?? days[0]);
        }
        $('#days').innerHTML = days.map((d) => `<button class="day ${d === selectedDay ? 'on' : ''}" role="tab" aria-selected="${d === selectedDay}" data-day="${d}">
            <small>${d === t.wd ? 'Hoje' : '&nbsp;'}</small>${DAY[d]}</button>`).join('');
        $$('[data-day]').forEach((b) => b.addEventListener('click', () => { selectedDay = Number(b.dataset.day); renderDays(); renderCard(); }));
    }

    function renderCard() {
        const t = nowHere();
        const list = classes.filter((c) => c.weekday === selectedDay).sort((a, b) => toMin(a.start_time) - toMin(b.start_time));
        $('#cardList').innerHTML = list.length ? list.map((c) => {
            const today = selectedDay === t.wd;
            const now = today && toMin(c.start_time) <= t.min && t.min < toMin(c.end_time);
            const done = today && toMin(c.end_time) <= t.min;
            return `<article class="bout ${now ? 'now' : ''} ${done ? 'done' : ''}" style="--c:${MOD_COLOR[c.modality] || 'var(--red)'}">
                <div class="bout-time">${esc(c.start_time)}<small>até ${esc(c.end_time)}</small></div>
                <div><div class="bout-name">${esc(MOD[c.modality] || c.modality)}</div>
                    <div class="bout-prof">${c.professor_name ? `Kru ${esc(c.professor_name)}` : 'Mais Team'}</div></div>
                <span class="bout-badge">${now ? 'Agora' : done ? 'Encerrada' : c.capacity ? `${c.capacity} vagas` : 'Aberta'}</span>
            </article>`;
        }).join('') : '<p class="empty">Sem treino nesse dia.</p>';
    }

    function renderLive() {
        const t = nowHere();
        const live = classes.find((c) => c.weekday === t.wd && toMin(c.start_time) <= t.min && t.min < toMin(c.end_time));
        const el = $('#live');
        if (live) {
            el.innerHTML = `<span class="dot"></span><span>Rolando agora: <strong>${esc(MOD[live.modality])}</strong> até ${esc(live.end_time)}</span>`;
            return;
        }
        for (let i = 0; i < 8; i++) {
            const wd = (t.wd + i) % 7;
            const next = classes.filter((c) => c.weekday === wd && (i > 0 || toMin(c.start_time) > t.min))
                .sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
            if (next) {
                const when = i === 0 ? 'hoje' : i === 1 ? 'amanhã' : DAY_LONG[wd].toLowerCase();
                el.innerHTML = `<span>Próximo treino: <strong>${esc(MOD[next.modality])}</strong> · ${when} às ${esc(next.start_time)}</span>`;
                return;
            }
        }
        el.textContent = 'Grade em atualização. Fale com a gente no WhatsApp.';
    }

    function applyClasses(list) {
        classes = list;
        $$('[data-when]').forEach((el) => { const txt = whenText(el.dataset.when); if (txt) el.textContent = txt; });
        $$('[data-class-count]').forEach((el) => { el.textContent = classes.length; });
        renderDays();
        renderCard();
        renderLive();
    }
    getJSON('/api/classes').then((list) => applyClasses(Array.isArray(list) && list.length ? list : FALLBACK)).catch(() => applyClasses(FALLBACK));
    setInterval(() => { if (classes.length) { renderCard(); renderLive(); } }, 60000);

    // ==================== QR de cadastro ====================
    function drawQr() {
        const box = $('#qrDemo');
        if (!box || !window.qrcode) return;
        const qr = window.qrcode(0, 'M');
        qr.addData(new URL('app/?cadastro', location.href.split(/[?#]/)[0]).href);
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 1, scalable: true });
    }
    if (window.qrcode) drawQr(); else window.addEventListener('load', drawQr);

    // ==================== equipe ====================
    getJSON('/api/team').then((team) => {
        if (!Array.isArray(team) || !team.length) return;
        $('#teamGrid').innerHTML = team.map((p) => {
            const photo = safeUrl(p.photo_url || '');
            const mods = String(p.modalities || '').split(',').filter((m) => MOD[m]);
            const initials = String(p.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
            return `<article class="coach reveal">
                <div class="coach-photo">${photo ? `<img src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy">` : `<span>${esc(initials)}</span>`}</div>
                <div class="coach-body"><h3>${esc(p.name)}</h3>${p.belt ? `<span class="coach-belt">${esc(p.belt)}</span>` : ''}
                    ${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
                    ${mods.length ? `<div class="chips">${mods.map((m) => `<span style="--c:${MOD_COLOR[m]}">${esc(MOD[m])}</span>`).join('')}</div>` : ''}</div>
            </article>`;
        }).join('');
        $('#equipe').hidden = false;
        observeReveal($('#equipe'));
    }).catch(() => {});

    // ==================== patrocinadores ====================
    getJSON('/api/sponsors').then((list) => {
        if (!Array.isArray(list) || !list.length) return;
        const slot = $('.sponsor-slot');
        slot.insertAdjacentHTML('beforebegin', list.map((s) => {
            const logo = safeUrl(s.logoUrl || '');
            const link = safeUrl(s.link || '');
            const inner = `${logo ? `<img src="${esc(logo)}" alt="${esc(s.name)}" loading="lazy">` : ''}<span>${esc(s.name)}</span>`;
            return link ? `<a class="sponsor" href="${esc(link)}" target="_blank" rel="noopener sponsored">${inner}</a>` : `<div class="sponsor">${inner}</div>`;
        }).join(''));
    }).catch(() => {});

    // ==================== galeria + lightbox ====================
    const YT = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
    let items = [];
    let current = 0;
    const lb = $('#lightbox');

    function show(i) {
        current = (i + items.length) % items.length;
        const it = items[current];
        const cap = it.title ? `<p><b>${esc(it.title)}</b>${it.description ? ` · ${esc(it.description)}` : ''}</p>` : '';
        $('#lbBody').innerHTML = it.yt
            ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${it.yt}?autoplay=1&rel=0" title="${esc(it.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>${cap}`
            : `<img src="${esc(it.src)}" alt="${esc(it.title || '')}">${cap}`;
        const multi = items.length > 1;
        $('#lbPrev').hidden = !multi;
        $('#lbNext').hidden = !multi;
    }
    function bindGallery() {
        $$('.g-item').forEach((el, i) => el.addEventListener('click', () => {
            if (!lb.showModal) return;
            show(i);
            lb.showModal();
        }));
    }
    $('#lbClose').addEventListener('click', () => lb.close());
    $('#lbPrev').addEventListener('click', () => show(current - 1));
    $('#lbNext').addEventListener('click', () => show(current + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { $('#lbBody').innerHTML = ''; });
    document.addEventListener('keydown', (e) => {
        if (!lb.open) return;
        if (e.key === 'ArrowLeft') show(current - 1);
        if (e.key === 'ArrowRight') show(current + 1);
    });

    // itens de exemplo enquanto o painel não tem fotos
    items = $$('.g-item img').map((img) => ({ src: img.src, title: img.alt }));
    bindGallery();

    getJSON('/api/gallery').then((list) => {
        const real = (Array.isArray(list) ? list : []).map((i) => ({
            ...i, yt: i.type === 'video' ? (String(i.url || '').match(YT) || [])[1] : null, src: i.type === 'image' ? safeUrl(i.url) : '',
        })).filter((i) => i.yt || i.src);
        if (!real.length) return;
        items = real;
        $('#gallery').innerHTML = items.map((it) => `<figure class="g-item">
            <img src="${esc(it.yt ? `https://i.ytimg.com/vi/${it.yt}/hqdefault.jpg` : it.src)}" alt="${esc(it.title || '')}" loading="lazy">
            ${it.yt ? '<span class="play" aria-hidden="true"></span>' : ''}${it.title ? `<figcaption>${esc(it.title)}</figcaption>` : ''}</figure>`).join('');
        bindGallery();
    }).catch(() => {});
})();
