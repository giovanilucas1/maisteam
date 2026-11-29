(() => {
    'use strict';

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
    const root = document.documentElement;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const isDesktop = () => window.innerWidth > 960;

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);

    const YT_REGEX = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
    const youtubeId = (url) => (String(url || '').match(YT_REGEX) || [])[1] || null;

    const safeUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('/uploads/')) return url;
        try {
            const u = new URL(url);
            return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
        } catch {
            return '';
        }
    };

    let settings = {};

    // =========================================================
    // Preloader → entrada do hero
    // =========================================================
    document.body.classList.add('loading');
    const started = performance.now();
    let introDone = false;

    function finishIntro() {
        if (introDone) return;
        introDone = true;
        const wait = Math.max(0, 1300 - (performance.now() - started));
        setTimeout(() => {
            $('#preloader')?.classList.add('done');
            document.body.classList.remove('loading');
            root.classList.add('ready');
            setTimeout(runCounters, 900);
        }, reducedMotion ? 0 : wait);
    }
    if (document.readyState === 'complete') finishIntro();
    else window.addEventListener('load', finishIntro);
    setTimeout(finishIntro, 3000); // não segura o visitante se algo demorar

    function runCounters() {
        $$('[data-count]').forEach((el) => {
            const target = Number(el.dataset.count);
            if (reducedMotion) { el.textContent = target; return; }
            const t0 = performance.now();
            const dur = 1600;
            const step = (t) => {
                const p = Math.min(1, (t - t0) / dur);
                el.textContent = Math.round(target * (1 - Math.pow(1 - p, 4)));
                if (p < 1) requestAnimationFrame(step);
            };
            el.textContent = '0';
            requestAnimationFrame(step);
        });
    }

    // =========================================================
    // Header, menu, progresso de rolagem
    // =========================================================
    const header = $('#siteHeader');
    const hamburger = $('#hamburger');
    const navMenu = $('#navMenu');
    const progress = $('#scrollProgress');
    const heroBg = $('#heroBg');

    function setMenu(open) {
        hamburger.classList.toggle('active', open);
        navMenu.classList.toggle('active', open);
        hamburger.setAttribute('aria-expanded', String(open));
        hamburger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        document.body.classList.toggle('no-scroll', open);
        header.classList.remove('hide');
    }
    hamburger.addEventListener('click', () => setMenu(!navMenu.classList.contains('active')));
    $$('.nav-link').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navMenu.classList.contains('active')) setMenu(false);
    });

    let lastY = window.scrollY;
    let scrollTicking = false;
    function onScroll() {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
        header.classList.toggle('scrolled', y > 30);
        if (!navMenu.classList.contains('active')) {
            header.classList.toggle('hide', y > lastY && y > 500);
        }
        if (heroBg && !reducedMotion && y < window.innerHeight * 1.2) {
            heroBg.style.transform = `translate3d(0, ${y * 0.35}px, 0) scale(1.08)`;
        }
        lastY = y;
        scrollTicking = false;
    }
    window.addEventListener('scroll', () => {
        if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(onScroll); }
    }, { passive: true });
    onScroll();

    // Link ativo do menu
    const sectionLinks = new Map($$('.nav-link').map((a) => [a.getAttribute('href').slice(1), a]));
    if ('IntersectionObserver' in window) {
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                $$('.nav-link.active').forEach((a) => a.classList.remove('active'));
                sectionLinks.get(entry.target.id)?.classList.add('active');
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sectionLinks.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
    }

    // =========================================================
    // Reveal ao rolar
    // =========================================================
    const revealObserver = 'IntersectionObserver' in window
        ? new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('visible');
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
        : null;

    function observeReveal(scope = document) {
        $$('.reveal:not(.visible)', scope).forEach((el, i) => {
            // pequeno escalonamento entre irmãos
            if (!el.style.transitionDelay && el.parentElement) {
                const idx = [...el.parentElement.children].indexOf(el);
                if (idx > 0 && idx < 8) el.style.transitionDelay = `${idx * 0.08}s`;
            }
            if (revealObserver) revealObserver.observe(el);
            else el.classList.add('visible');
        });
    }
    observeReveal();

    // Rede de segurança para saltos rápidos (clique no menu, tecla End...):
    // ao parar de rolar, revela tudo que já está na tela ou acima dela.
    let revealTimer;
    window.addEventListener('scroll', () => {
        clearTimeout(revealTimer);
        revealTimer = setTimeout(() => {
            $$('.reveal:not(.visible)').forEach((el) => {
                if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('visible');
            });
        }, 180);
    }, { passive: true });

    // =========================================================
    // Cursor, botões magnéticos, spotlight, tilt do emblema
    // =========================================================
    if (finePointer && !reducedMotion) {
        root.classList.add('has-cursor');
        const ring = $('#cursor');
        const dot = $('#cursorDot');
        let mx = -100, my = -100, rx = -100, ry = -100;

        window.addEventListener('pointermove', (e) => {
            mx = e.clientX; my = e.clientY;
            dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
        }, { passive: true });

        (function loop() {
            rx += (mx - rx) * 0.18;
            ry += (my - ry) * 0.18;
            ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
            requestAnimationFrame(loop);
        })();

        document.addEventListener('pointerover', (e) => {
            const hit = e.target.closest('a, button, .mod-panel:not(.active), .gallery-media, .choice, input, textarea');
            ring.classList.toggle('hover', !!hit);
        });
        document.addEventListener('pointerleave', () => { mx = my = -100; });

        $$('.magnetic').forEach((el) => {
            el.addEventListener('pointermove', (e) => {
                const r = el.getBoundingClientRect();
                const x = (e.clientX - r.left - r.width / 2) * 0.25;
                const y = (e.clientY - r.top - r.height / 2) * 0.35;
                el.style.transform = `translate(${x}px, ${y}px)`;
            });
            el.addEventListener('pointerleave', () => { el.style.transform = ''; });
        });

        // Emblema do hero acompanha o mouse em 3D
        const hero = $('#inicio');
        const emblem = $('.emblem');
        hero.addEventListener('pointermove', (e) => {
            const r = hero.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            emblem.style.transform = `rotateY(${px * 22}deg) rotateX(${-py * 22}deg)`;
        });
        hero.addEventListener('pointerleave', () => { emblem.style.transform = ''; });
    }

    document.addEventListener('pointermove', (e) => {
        const card = e.target.closest?.('.spotlight');
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });

    // =========================================================
    // Faíscas do hero (canvas)
    // =========================================================
    (function embers() {
        const canvas = $('#embers');
        if (!canvas || reducedMotion) return;
        const ctx = canvas.getContext('2d');
        let w = 0, h = 0, dpr = 1, particles = [], running = false, raf = 0;

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = canvas.clientWidth; h = canvas.clientHeight;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = Math.min(110, Math.round(w / 14));
            particles = Array.from({ length: count }, () => spawn(true));
        }

        function spawn(initial) {
            const big = Math.random() < 0.12;
            return {
                x: Math.random() * w,
                y: initial ? Math.random() * h : h + 10,
                r: big ? 1.8 + Math.random() * 2.2 : 0.6 + Math.random() * 1.4,
                vy: 0.35 + Math.random() * 1.1,
                vx: (Math.random() - 0.5) * 0.3,
                phase: Math.random() * Math.PI * 2,
                sway: 0.4 + Math.random() * 1.2,
                life: 0,
                max: 280 + Math.random() * 380,
                hue: 18 + Math.random() * 22,
            };
        }

        function frame() {
            ctx.clearRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.life++;
                p.phase += 0.02;
                p.y -= p.vy;
                p.x += p.vx + Math.sin(p.phase) * p.sway * 0.35;
                const t = p.life / p.max;
                const alpha = Math.sin(Math.min(1, t) * Math.PI) * 0.9;
                if (t >= 1 || p.y < -20) { particles[i] = spawn(false); continue; }

                const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
                g.addColorStop(0, `hsla(${p.hue}, 100%, 65%, ${alpha})`);
                g.addColorStop(0.3, `hsla(${p.hue}, 100%, 50%, ${alpha * 0.35})`);
                g.addColorStop(1, 'hsla(20, 100%, 50%, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            raf = requestAnimationFrame(frame);
        }

        function start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } }
        function stop() { running = false; cancelAnimationFrame(raf); }

        resize();
        let resizeTimer;
        window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 200); });
        document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(canvas);
        } else {
            start();
        }
    })();

    // =========================================================
    // Modalidades: painéis expansíveis
    // =========================================================
    const panels = $$('.mod-panel');
    function activatePanel(panel) {
        panels.forEach((p) => p.classList.toggle('active', p === panel));
    }
    panels.forEach((panel) => {
        panel.addEventListener('click', () => activatePanel(panel));
        panel.addEventListener('focus', () => activatePanel(panel));
        panel.addEventListener('mouseenter', () => { if (finePointer && isDesktop()) activatePanel(panel); });
    });

    // =========================================================
    // Horários: ao vivo / próximo treino + filtro por modalidade
    // =========================================================
    const table = $('#scheduleTable');
    const MOD_NAMES = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
    const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const DAY_TITLES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
    const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

    // Grade padrão (igual ao HTML) até a API responder
    let classes = $$('tbody tr', table).flatMap((tr) => $$('td', tr).map((td) => ({
        id: `${tr.dataset.start}-${td.dataset.day}`, modality: td.dataset.mod, weekday: Number(td.dataset.day),
        start_time: tr.dataset.start, end_time: tr.dataset.end, professor_name: null,
    })));

    function buildSchedule() {
        const days = DAY_ORDER.filter((d) => classes.some((c) => c.weekday === d));
        const slots = [...new Set(classes.map((c) => `${c.start_time}|${c.end_time}`))]
            .sort((a, b) => toMin(a.split('|')[0]) - toMin(b.split('|')[0]));

        table.querySelector('thead').innerHTML = `<tr><th scope="col">Horário</th>${days.map((d) => `<th scope="col" data-day="${d}">${DAY_TITLES[d]}</th>`).join('')}</tr>`;
        table.querySelector('tbody').innerHTML = slots.map((slot) => {
            const [start, end] = slot.split('|');
            return `<tr><th scope="row">${start} – ${end}</th>${days.map((d) => {
                const here = classes.filter((c) => c.weekday === d && c.start_time === start && c.end_time === end);
                return `<td data-day="${d}">${here.map((c) => `<span class="cls" data-mod="${c.modality}" data-id="${c.id}"
                    title="${escapeHtml(MOD_NAMES[c.modality])}${c.professor_name ? ` · Prof. ${escapeHtml(c.professor_name)}` : ''}">${escapeHtml(MOD_NAMES[c.modality] || c.modality)}</span>`).join('') || '<span class="cls-empty">—</span>'}</td>`;
            }).join('')}</tr>`;
        }).join('');
        table.style.minWidth = `${Math.max(560, 140 + days.length * 130)}px`;

        // contagem de treinos no hero
        const countEl = $('[data-count="15"], [data-count-classes]');
        if (countEl) { countEl.dataset.countClasses = '1'; countEl.dataset.count = String(classes.length); if (introDone) countEl.textContent = classes.length; }

        // "Seg · Qua · Sex 09h | Ter · Qui 15h" nos painéis de modalidade
        $$('[data-mod-when]').forEach((el) => {
            const mine = classes.filter((c) => c.modality === el.dataset.modWhen);
            const byTime = {};
            for (const c of mine) (byTime[c.start_time] ||= []).push(c.weekday);
            el.innerHTML = Object.entries(byTime).sort((a, b) => toMin(a[0]) - toMin(b[0])).slice(0, 3)
                .map(([t, ds]) => `<strong>${DAY_ORDER.filter((d) => ds.includes(d)).map((d) => DAY_SHORT[d]).join(' · ')}</strong> ${t.replace(':00', 'h').replace(':', 'h')}`)
                .join(' &nbsp;|&nbsp; ') || 'Horários sob consulta';
        });

        updateSchedule();
        const activeChip = $('#modFilter .chip.active');
        if (activeChip) filterSchedule(activeChip.dataset.mod);
    }

    function updateSchedule() {
        const now = new Date();
        const day = now.getDay();
        const mins = now.getHours() * 60 + now.getMinutes();
        const widget = $('#nowWidget');
        const cellOf = (c) => $(`.cls[data-id="${c.id}"]`, table);

        $$('.today, .live, .next', table).forEach((el) => el.classList.remove('today', 'live', 'next'));
        $$(`[data-day="${day}"]`, table).forEach((el) => el.classList.add('today'));

        const live = classes.find((c) => c.weekday === day && mins >= toMin(c.start_time) && mins < toMin(c.end_time));
        if (live) {
            cellOf(live)?.classList.add('live');
            widget.className = 'now-widget reveal visible is-live';
            widget.innerHTML = `<span class="live-dot"></span><span class="now-tag">Ao vivo</span>
                <span class="now-label">Rolando agora: <strong>${escapeHtml(MOD_NAMES[live.modality])}</strong> até ${live.end_time}</span>`;
            return;
        }

        for (let offset = 0; offset <= 7; offset++) {
            const d = (day + offset) % 7;
            const next = classes
                .filter((c) => c.weekday === d && (offset > 0 || toMin(c.start_time) > mins))
                .sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
            if (!next) continue;
            cellOf(next)?.classList.add('next');
            const when = offset === 0 ? 'hoje' : offset === 1 ? 'amanhã' : DAY_NAMES[d];
            widget.className = 'now-widget reveal visible';
            widget.innerHTML = `<span class="now-tag">Próximo treino</span>
                <span class="now-label"><strong>${escapeHtml(MOD_NAMES[next.modality])}</strong> · ${when} às ${next.start_time}</span>
                <a class="now-cta" href="app/">Confirmar presença →</a>`;
            return;
        }
        widget.innerHTML = '<span class="now-label">Grade em atualização. Fale com a gente no WhatsApp.</span>';
    }
    buildSchedule();
    setInterval(updateSchedule, 60 * 1000);

    async function loadClasses() {
        try {
            const res = await fetch('/api/classes');
            if (!res.ok) throw new Error(res.status);
            const data = await res.json();
            if (data.length) { classes = data; buildSchedule(); }
        } catch (err) {
            console.warn('Grade indisponível, usando a padrão:', err);
        }
    }

    function filterSchedule(mod) {
        $$('#modFilter .chip').forEach((c) => {
            const on = c.dataset.mod === mod;
            c.classList.toggle('active', on);
            c.setAttribute('aria-pressed', String(on));
        });
        table.classList.toggle('filtering', mod !== 'all');
        $$('.cls', table).forEach((el) => el.classList.toggle('match', el.dataset.mod === mod));
    }
    $('#modFilter').addEventListener('click', (e) => {
        const chip = e.target.closest('[data-mod]');
        if (chip) filterSchedule(chip.dataset.mod);
    });
    $$('[data-mod-filter]').forEach((a) => a.addEventListener('click', () => filterSchedule(a.dataset.modFilter)));

    // =========================================================
    // FAQ
    // =========================================================
    const faqItems = $$('.faq-item');
    faqItems.forEach((item) => {
        const question = $('.faq-question', item);
        const answer = $('.faq-answer', item);
        question.addEventListener('click', () => {
            const wasOpen = item.classList.contains('active');
            faqItems.forEach((other) => {
                other.classList.remove('active');
                $('.faq-question', other).setAttribute('aria-expanded', 'false');
                $('.faq-answer', other).style.maxHeight = null;
            });
            if (!wasOpen) {
                item.classList.add('active');
                question.setAttribute('aria-expanded', 'true');
                answer.style.maxHeight = answer.scrollHeight + 'px';
            }
        });
    });

    // =========================================================
    // WhatsApp + formulário
    // =========================================================
    const whatsappUrl = (text) => settings.whatsapp
        ? `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(text)}`
        : null;

    function formatPhone(digits) {
        const d = String(digits).replace(/^55/, '');
        if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
        if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
        return d;
    }

    function applyWhatsapp() {
        $$('[data-whatsapp]').forEach((el) => {
            const url = whatsappUrl(el.dataset.whatsapp);
            if (!url) return;
            el.href = url;
            el.target = '_blank';
            el.rel = 'noopener';
        });
        $('#floatBtn').hidden = !settings.whatsapp;
        if (settings.whatsapp) {
            $('#whatsappRow').hidden = false;
            const link = $('#whatsappDisplay');
            link.textContent = formatPhone(settings.whatsapp);
            link.href = whatsappUrl('Olá! Vim pelo site da Mais Team.');
        }
    }

    const phoneInput = $('#phone');
    phoneInput.addEventListener('input', () => {
        const d = phoneInput.value.replace(/\D/g, '').slice(0, 11);
        let out = d;
        if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
        if (d.length > 7) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
        phoneInput.value = out;
    });

    const form = $('#whatsappForm');
    const formNote = $('#formNote');
    const choiceGroup = $('.choice-group', form);
    form.addEventListener('input', (e) => e.target.classList?.remove('invalid'));
    form.addEventListener('change', () => choiceGroup.classList.remove('invalid'));

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameEl = $('#name');
        const name = nameEl.value.trim();
        const phone = phoneInput.value.trim();
        const modalidade = $('input[name="modalidade"]:checked', form)?.value || '';
        const message = $('#message').value.trim();

        nameEl.classList.toggle('invalid', !name);
        phoneInput.classList.toggle('invalid', phone.replace(/\D/g, '').length < 10);
        choiceGroup.classList.toggle('invalid', !modalidade);
        const firstBad = !name ? nameEl : phone.replace(/\D/g, '').length < 10 ? phoneInput : !modalidade ? $('.choice input', form) : null;
        if (firstBad) {
            formNote.textContent = 'Preencha nome, telefone com DDD e escolha a modalidade.';
            formNote.classList.add('warn');
            firstBad.focus();
            return;
        }

        const text = `Olá! Me chamo *${name}* (${phone}).\nTenho interesse em: *${modalidade}*.` +
            (message ? `\n\nMensagem: ${message}` : '');
        const url = whatsappUrl(text);
        if (!url) {
            formNote.textContent = 'O WhatsApp da academia ainda não foi cadastrado. Tente novamente mais tarde.';
            formNote.classList.add('warn');
            return;
        }
        formNote.textContent = 'Abrindo o WhatsApp... 🥊';
        formNote.classList.remove('warn');
        window.open(url, '_blank', 'noopener');
    });

    // =========================================================
    // Configurações do site (vindas do painel)
    // =========================================================
    function applySettings() {
        applyWhatsapp();
        if (settings.address) $$('[data-setting="address"]').forEach((el) => { el.textContent = settings.address; });
        const q = settings.mapsQuery || settings.address;
        if (q) $('#mapFrame').src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
        $$('[data-social]').forEach((el) => {
            const url = safeUrl(settings[el.dataset.social]);
            el.hidden = !url;
            if (url) el.href = url;
        });
    }

    async function loadSettings() {
        try {
            const res = await fetch('/api/settings');
            if (!res.ok) throw new Error(res.status);
            settings = await res.json();
            applySettings();
        } catch (err) {
            console.warn('Configurações indisponíveis:', err);
        }
    }

    // =========================================================
    // Patrocinadores (marquee quando há 3 ou mais)
    // =========================================================
    async function loadSponsors() {
        try {
            const res = await fetch('/api/sponsors');
            if (!res.ok) throw new Error(res.status);
            const sponsors = await res.json();
            if (!sponsors.length) return; // mantém o padrão do HTML

            const track = $('#sponsorsContainer');
            const card = (s, hidden) => {
                const logo = safeUrl(s.logoUrl);
                const link = safeUrl(s.link);
                const aria = hidden ? ' aria-hidden="true" tabindex="-1"' : '';
                const inner = `
                    ${logo ? `<img src="${escapeHtml(logo)}" alt="${hidden ? '' : escapeHtml(s.name)}" loading="lazy">` : ''}
                    <div class="sponsor-name">${escapeHtml(s.name)}</div>
                    ${link ? '<span class="sponsor-link">Visitar →</span>' : ''}`;
                return link
                    ? `<a class="sponsor-item" href="${escapeHtml(link)}" target="_blank" rel="noopener sponsored"${aria}>${inner}</a>`
                    : `<div class="sponsor-item"${hidden ? ' aria-hidden="true"' : ''}>${inner}</div>`;
            };

            const scroll = sponsors.length >= 3 && !reducedMotion;
            let html = sponsors.map((s) => card(s, false)).join('');
            if (scroll) {
                // repete até cobrir a tela e duplica para o loop ficar contínuo
                let set = sponsors;
                while (set.length * 270 < window.innerWidth) set = set.concat(sponsors);
                html = set.map((s, i) => card(s, i >= sponsors.length)).join('') + set.map((s) => card(s, true)).join('');
            }
            track.innerHTML = html;
            track.classList.toggle('scrolling', scroll);
            $('#sponsorsWrap').hidden = false;
        } catch (err) {
            console.warn('Patrocinadores indisponíveis:', err);
        }
    }

    // =========================================================
    // Galeria (bento) + lightbox
    // =========================================================
    let galleryItems = [];
    let visibleItems = [];
    let currentFilter = 'all';

    const sizeClass = (i, total) => {
        if (total < 3) return 'wide';
        const k = i % 7;
        return k === 0 ? 'big' : k === 5 ? 'wide' : '';
    };

    function renderGallery() {
        const container = $('#galleryContainer');
        visibleItems = galleryItems.filter((i) => currentFilter === 'all' || i.type === currentFilter);

        if (!visibleItems.length) {
            container.innerHTML = galleryItems.length
                ? '<div class="empty-state"><strong>Nada aqui ainda</strong>Nenhum item nessa categoria.</div>'
                : '<div class="empty-state"><strong>Em breve</strong>Fotos e vídeos dos nossos treinos e eventos.</div>';
            return;
        }

        container.innerHTML = visibleItems.map((item, index) => {
            const title = escapeHtml(item.title);
            const media = item.type === 'video'
                ? `<button class="gallery-media is-video" data-index="${index}" aria-label="Assistir vídeo: ${title}">
                       <img src="https://i.ytimg.com/vi/${item.ytId}/hqdefault.jpg" alt="" loading="lazy">
                       <span class="play-icon" aria-hidden="true"></span>
                   </button>`
                : `<button class="gallery-media" data-index="${index}" aria-label="Ampliar foto: ${title}">
                       <img src="${escapeHtml(item.src)}" alt="${title}" loading="lazy">
                   </button>`;
            return `
                <article class="gallery-item reveal ${sizeClass(index, visibleItems.length)}">
                    ${media}
                    <span class="type-badge">${item.type === 'video' ? '▶ Vídeo' : 'Foto'}</span>
                    <div class="gallery-item-content">
                        <h3>${title}</h3>
                        ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
                    </div>
                </article>`;
        }).join('');
        observeReveal(container);
    }

    async function loadGallery() {
        const container = $('#galleryContainer');
        try {
            const res = await fetch('/api/gallery');
            if (!res.ok) throw new Error(res.status);
            const items = await res.json();
            galleryItems = items
                .map((i) => ({ ...i, ytId: i.type === 'video' ? youtubeId(i.url) : null, src: i.type === 'image' ? safeUrl(i.url) : '' }))
                .filter((i) => (i.type === 'video' ? i.ytId : i.src));
            const hasBoth = galleryItems.some((i) => i.type === 'video') && galleryItems.some((i) => i.type === 'image');
            $('#galleryFilters').hidden = !hasBoth;
            renderGallery();
        } catch (err) {
            console.warn('Galeria indisponível:', err);
            container.innerHTML = '<div class="empty-state"><strong>Em breve</strong>Fotos e vídeos dos nossos treinos e eventos.</div>';
        }
    }

    $('#galleryFilters').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-filter]');
        if (!btn) return;
        currentFilter = btn.dataset.filter;
        $$('#galleryFilters [data-filter]').forEach((b) => {
            b.classList.toggle('active', b === btn);
            b.setAttribute('aria-pressed', String(b === btn));
        });
        renderGallery();
    });

    const lightbox = $('#lightbox');
    const lightboxInner = $('#lightboxInner');
    let lightboxIndex = 0;
    let lastFocus = null;

    function showLightbox(index) {
        lightboxIndex = (index + visibleItems.length) % visibleItems.length;
        const item = visibleItems[lightboxIndex];
        const caption = `<div class="lightbox-caption"><strong>${escapeHtml(item.title)}</strong>${escapeHtml(item.description || '')}</div>`;
        lightboxInner.innerHTML = item.type === 'video'
            ? `<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${item.ytId}?autoplay=1&rel=0"
                   title="${escapeHtml(item.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>${caption}`
            : `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}">${caption}`;
        // reinicia a animação de entrada
        lightboxInner.style.animation = 'none';
        void lightboxInner.offsetWidth;
        lightboxInner.style.animation = '';
        const multiple = visibleItems.length > 1;
        $('#lightboxPrev').hidden = !multiple;
        $('#lightboxNext').hidden = !multiple;
    }

    function openLightbox(index) {
        lastFocus = document.activeElement;
        showLightbox(index);
        lightbox.classList.add('open');
        document.body.classList.add('no-scroll');
        $('#lightboxClose').focus();
    }

    function closeLightbox() {
        lightbox.classList.remove('open');
        lightboxInner.innerHTML = '';
        document.body.classList.remove('no-scroll');
        lastFocus?.focus();
    }

    $('#galleryContainer').addEventListener('click', (e) => {
        const btn = e.target.closest('.gallery-media');
        if (btn) openLightbox(Number(btn.dataset.index));
    });
    $('#lightboxClose').addEventListener('click', closeLightbox);
    $('#lightboxPrev').addEventListener('click', () => showLightbox(lightboxIndex - 1));
    $('#lightboxNext').addEventListener('click', () => showLightbox(lightboxIndex + 1));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('open')) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft' && visibleItems.length > 1) showLightbox(lightboxIndex - 1);
        if (e.key === 'ArrowRight' && visibleItems.length > 1) showLightbox(lightboxIndex + 1);
    });

    // =========================================================
    // Equipe (professores cadastrados no painel)
    // =========================================================
    async function loadTeam() {
        const section = $('#equipe');
        if (!section) return;
        try {
            const res = await fetch('/api/team');
            if (!res.ok) throw new Error(res.status);
            const team = await res.json();
            if (!team.length) return; // seção fica escondida
            const initials = (n) => String(n).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
            $('#teamGrid').innerHTML = team.map((p, i) => {
                const mods = String(p.modalities || '').split(',').filter((m) => MOD_NAMES[m]);
                const photo = safeUrl(p.photo_url);
                return `<article class="coach spotlight reveal" style="transition-delay:${i * 0.08}s">
                    <div class="coach-photo">${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(p.name)}" loading="lazy">` : `<span>${escapeHtml(initials(p.name))}</span>`}</div>
                    <div class="coach-body">
                        ${p.belt ? `<span class="coach-belt">${escapeHtml(p.belt)}</span>` : ''}
                        <h3>${escapeHtml(p.name)}</h3>
                        ${mods.length ? `<div class="coach-mods">${mods.map((m) => `<span class="cls" data-mod="${m}">${MOD_NAMES[m]}</span>`).join('')}</div>` : ''}
                        ${p.bio ? `<p>${escapeHtml(p.bio)}</p>` : ''}
                    </div>
                </article>`;
            }).join('');
            section.hidden = false;
            observeReveal(section);
        } catch (err) {
            console.warn('Equipe indisponível:', err);
        }
    }

    // =========================================================
    // Início
    // =========================================================
    $('#year').textContent = new Date().getFullYear();
    loadSettings();
    loadClasses();
    loadTeam();
    loadSponsors();
    loadGallery();
})();
