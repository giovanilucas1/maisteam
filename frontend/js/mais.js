(() => {
    'use strict';

    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const safeUrl = (u) => {
        if (!u || !String(u).trim()) return '';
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
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const TZ = 'America/Sao_Paulo';
    const MOD = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
    const MOD_SHORT = { muay: 'Muay Thai', kids: 'Kids', fem: 'Feminino', spar: 'Sparring' };
    const MOD_COLOR = { muay: 'var(--muay)', kids: 'var(--kids)', fem: 'var(--fem)', spar: 'var(--spar)' };
    const DAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const DAY_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const ORDER = [1, 2, 3, 4, 5, 6, 0];

    // grade usada se a API não responder (a mesma grade inicial do servidor)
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

    // ==================== cabeçalho, menu, rolagem ====================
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
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 30);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if ('IntersectionObserver' in window) {
        const navObs = new IntersectionObserver((entries) => entries.forEach((en) => {
            if (en.isIntersecting) $$('a', nav).forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${en.target.id}`));
        }), { rootMargin: '-45% 0px -50% 0px' });
        $$('main section[id]').forEach((s) => navObs.observe(s));
    }

    const revealObs = 'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); }
        }), { threshold: 0.12 })
        : null;
    const observeReveal = (scope = document) => $$('.reveal:not(.in)', scope).forEach((el) => (revealObs ? revealObs.observe(el) : el.classList.add('in')));
    observeReveal();
    $('#year').textContent = new Date().getFullYear();

    // ==================== abertura: Sak Yant se desenha + parallax ====================
    requestAnimationFrame(() => setTimeout(() => document.documentElement.classList.add('loaded'), 200));
    const heroThai = $('#heroThai');
    if (heroThai && !reduced) {
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            if (y < 1200) heroThai.style.transform = `translate(calc(-50% + ${y * -0.25}px), calc(-50% + ${y * 0.15}px))`;
        }, { passive: true });
    }

    // ==================== cronômetro de luta: cada seção é um round ====================
    const clock = $('#fightClock');
    if (clock) {
        const rounded = $$('[data-round]');
        let lastRound = null;
        const tickClock = () => {
            const mid = window.scrollY + window.innerHeight * 0.45;
            const current = rounded.find((el) => {
                const top = el.offsetTop;
                return mid >= top && mid < top + el.offsetHeight;
            }) || rounded[rounded.length - 1];
            const round = Number(current.dataset.round);
            const same = rounded.filter((el) => Number(el.dataset.round) === round && !el.hidden);
            const start = same[0].offsetTop;
            const end = same[same.length - 1].offsetTop + same[same.length - 1].offsetHeight;
            const prog = Math.min(1, Math.max(0, (mid - start) / Math.max(1, end - start)));
            const secs = Math.round(180 * (1 - prog));
            $('#fcRound').textContent = round === 0 ? 'Wai Kru' : `Round ${round}`;
            $('#fcTime').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
            $('#fcBar').style.transform = `scaleX(${1 - prog})`;
            if (lastRound !== null && round !== lastRound && !reduced) {
                clock.classList.remove('ding');
                void clock.offsetWidth;
                clock.classList.add('ding');
                setTimeout(() => clock.classList.remove('ding'), 900);
            }
            lastRound = round;
        };
        let raf = 0;
        window.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tickClock); }, { passive: true });
        window.addEventListener('resize', tickClock);
        tickClock();
    }

    // ==================== round 1: as 8 armas ====================
    const WEAPONS = {
        mat: { thai: 'หมัด', roman: 'Mat', name: 'Socos', desc: 'Os punhos abrem espaço e preparam os golpes mais pesados.', tech: ['Mat Trong · direto', 'Mat Wiang San · gancho', 'Mat Ngat · uppercut', 'Mat Wiang Klap · giratório'] },
        sok: { thai: 'ศอก', roman: 'Sok', name: 'Cotoveladas', desc: 'A arma mais cortante do Muay Thai, decisiva na curta distância.', tech: ['Sok Tad · horizontal', 'Sok Ti · descendente', 'Sok Ngat · ascendente', 'Sok Klap · giratória'] },
        khao: { thai: 'เข่า', roman: 'Khao', name: 'Joelhadas', desc: 'Dominam o clinch, quando a luta fica corpo a corpo.', tech: ['Khao Trong · reta', 'Khao Chiang · diagonal', 'Khao Loi · voadora'] },
        te: { thai: 'เตะ', roman: 'Te', name: 'Chutes de canela', desc: 'O chute circular com a canela é a marca registrada do Muay Thai.', tech: ['Te Tad · circular', 'Te Kha · na coxa', 'Teep · frontal'] },
    };
    const wheel = $('#wheel');
    if (wheel) {
        const order = ['mat', 'sok', 'khao', 'te'];
        let wIdx = 0;
        let wTimer = null;
        const showWeapon = (key) => {
            const w = WEAPONS[key];
            const center = $('#wheelCenter');
            center.classList.remove('swap');
            void center.offsetWidth;
            center.classList.add('swap');
            center.innerHTML = `<span class="wc-thai" lang="th">${w.thai}</span><span class="wc-roman">${w.roman}</span>
                <span class="wc-name">${w.name} <small>×2</small></span><span class="wc-desc">${w.desc}</span>
                <span class="wc-tech">${w.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</span>`;
            $$('.weapon', wheel).forEach((b) => b.classList.toggle('on', b.dataset.w === key));
            wIdx = order.indexOf(key);
        };
        $$('.weapon', wheel).forEach((b) => b.addEventListener('click', () => { clearInterval(wTimer); showWeapon(b.dataset.w); }));
        showWeapon('te');
        if (!reduced) wTimer = setInterval(() => showWeapon(order[(wIdx + 1) % order.length]), 4200);
    }

    // ==================== configurações ====================
    let settings = {};
    const waUrl = (text) => (settings.whatsapp ? `https://wa.me/55${settings.whatsapp}?text=${encodeURIComponent(text)}` : null);

    function applyWa(scope = document) {
        $$('[data-wa]', scope).forEach((el) => {
            if (el.tagName !== 'A') return;
            const url = waUrl(el.dataset.wa);
            if (url) { el.href = url; el.target = '_blank'; el.rel = 'noopener'; }
        });
    }
    function applySettings() {
        // fotos que o professor trocou pelo app
        const img = settings.images || {};
        const heroImg = $('.hero-bg img');
        if (img.hero && heroImg) heroImg.src = img.hero;
        ['muay', 'kids', 'fem'].forEach((k) => {
            const btn = $(`.show-item[data-mod="${k}"]`);
            if (!img[k] || !btn) return;
            btn.dataset.img = img[k];
            if (btn.classList.contains('on')) $('#showImg').src = img[k];
        });
        applyWa();
        $('#waFloat').hidden = !settings.whatsapp;
        if (settings.whatsapp) {
            const d = settings.whatsapp;
            const link = $('#waLink');
            link.hidden = false;
            link.href = waUrl('Olá! Vim pelo site da Mais Team.');
            link.textContent = `WhatsApp ${d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d}`;
        }
        if (settings.address) $$('[data-setting="address"]').forEach((el) => { el.textContent = settings.address; });
        const q = settings.mapsQuery || settings.address;
        if (q) $('#map').src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
        $$('[data-social]').forEach((a) => {
            const url = safeUrl(settings[a.dataset.social] || '');
            a.hidden = !url;
            if (url) a.href = url;
        });
        $$('[data-social-link]').forEach((a) => {
            const url = safeUrl(settings[a.dataset.socialLink] || '');
            a.hidden = !url;
            if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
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
        note.textContent = 'Abrindo o WhatsApp…';
        note.className = 'form-note';
        window.open(url, '_blank', 'noopener');
    });

    // ==================== vitrine de turmas ====================
    const showImg = $('#showImg');
    $$('.show-item').forEach((item) => item.addEventListener('click', () => {
        if (item.classList.contains('on')) return;
        $$('.show-item').forEach((b) => { b.classList.toggle('on', b === item); b.setAttribute('aria-selected', String(b === item)); });
        $('#showNum').textContent = item.dataset.num;
        const cta = $('#showCta');
        cta.dataset.wa = item.dataset.wa;
        applyWa(cta.parentElement);
        showImg.classList.add('swap');
        setTimeout(() => {
            showImg.src = item.dataset.img;
            showImg.alt = `Turma ${item.querySelector('b').textContent}`;
            showImg.onload = () => showImg.classList.remove('swap');
            if (showImg.complete) showImg.classList.remove('swap');
        }, reduced ? 0 : 300);
    }));

    // ==================== agenda ====================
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
            const run = days.length >= 3 && idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
            return `${run ? `${DAY[days[0]]} a ${DAY[days[days.length - 1]]}` : days.map((d) => DAY[d]).join(' · ')} ${hShort(t)}`;
        }).join(' | ');
    }

    const state = (c, t) => {
        if (c.weekday !== t.wd) return '';
        if (toMin(c.start_time) <= t.min && t.min < toMin(c.end_time)) return 'now';
        return toMin(c.end_time) <= t.min ? 'done' : '';
    };

    function renderTimeline() {
        const t = nowHere();
        const days = ORDER.filter((d) => classes.some((c) => c.weekday === d));
        // blocos de horas com aula; horas vazias viram uma faixa fina de "intervalo"
        const HOUR = 56;
        const GAP = 26;
        const spans = classes.map((c) => [Math.floor(toMin(c.start_time) / 60) * 60, Math.ceil(toMin(c.end_time) / 60) * 60]).sort((a, b) => a[0] - b[0]);
        const segs = [];
        for (const [s, e] of spans) {
            const last = segs[segs.length - 1];
            if (last && s <= last.end) last.end = Math.max(last.end, e);
            else segs.push({ start: s, end: e });
        }
        let y = 0;
        segs.forEach((sg, i) => { if (i) y += GAP; sg.y = y; y += ((sg.end - sg.start) / 60) * HOUR; });
        const height = y;
        const yOf = (m) => {
            const sg = segs.find((x) => m >= x.start && m <= x.end);
            return sg ? sg.y + ((m - sg.start) / 60) * HOUR : null;
        };
        const hours = [];
        const gaps = [];
        segs.forEach((sg, i) => {
            for (let m = sg.start; m <= sg.end; m += 60) hours.push(`<span style="top:${52 + yOf(m)}px">${String(m / 60).padStart(2, '0')}h</span>`);
            if (i) gaps.push(`<div class="tl-gap" style="top:${sg.y - GAP}px;height:${GAP}px"><span>intervalo</span></div>`);
            gaps.push(`<div class="tl-seg" style="top:${sg.y}px;height:${((sg.end - sg.start) / 60) * HOUR}px;background-size:100% ${HOUR}px"></div>`);
        });
        const lineY = t.min >= segs[0].start && t.min <= segs[segs.length - 1].end ? yOf(t.min) : null;

        $('#timeline').innerHTML = `
            <div class="tl-hours" style="height:${height + 52}px">${hours.join('')}</div>
            <div class="tl-cols" style="grid-template-columns:repeat(${days.length},1fr)">
                ${days.map((d) => `<div class="tl-col ${d === t.wd ? 'today' : ''}">
                    <div class="tl-head">${d === t.wd ? '<small>Hoje</small>' : ''}${DAY[d]}</div>
                    <div class="tl-body" style="height:${height}px">
                        ${gaps.join('')}
                        ${classes.filter((c) => c.weekday === d).map((c) => `<div class="tl-block ${state(c, t)}" style="--c:${MOD_COLOR[c.modality] || 'var(--red)'};top:${yOf(toMin(c.start_time)) + 3}px;height:${yOf(toMin(c.end_time)) - yOf(toMin(c.start_time)) - 6}px"
                            title="${esc(MOD[c.modality])} · ${esc(c.start_time)}–${esc(c.end_time)}${c.professor_name ? ` · ${esc(c.professor_name)}` : ''}">
                            <b>${esc(MOD_SHORT[c.modality] || c.modality)}</b><span>${esc(c.start_time)}–${esc(c.end_time)}</span></div>`).join('')}
                        ${d === t.wd && lineY !== null ? `<div class="tl-now" style="top:${lineY}px"></div>` : ''}
                    </div></div>`).join('')}
            </div>`;
    }

    function renderMobile() {
        const t = nowHere();
        const days = ORDER.filter((d) => classes.some((c) => c.weekday === d));
        if (selectedDay === null || !days.includes(selectedDay)) {
            selectedDay = days.includes(t.wd) ? t.wd : (ORDER.slice(ORDER.indexOf(t.wd)).concat(ORDER).find((d) => days.includes(d)) ?? days[0]);
        }
        $('#days').innerHTML = days.map((d) => `<button class="day ${d === selectedDay ? 'on' : ''}" role="tab" aria-selected="${d === selectedDay}" data-day="${d}">
            <small>${d === t.wd ? 'Hoje' : ''}</small>${DAY[d]}</button>`).join('');
        $$('[data-day]').forEach((b) => b.addEventListener('click', () => { selectedDay = Number(b.dataset.day); renderMobile(); }));
        const list = classes.filter((c) => c.weekday === selectedDay).sort((a, b) => toMin(a.start_time) - toMin(b.start_time));
        $('#dayList').innerHTML = list.map((c) => {
            const st = state(c, t);
            return `<div class="slot ${st}" style="--c:${MOD_COLOR[c.modality] || 'var(--red)'}">
                <time>${esc(c.start_time)}<small>até ${esc(c.end_time)}</small></time>
                <div><b>${esc(MOD[c.modality] || c.modality)}</b><span>${c.professor_name ? `Kru ${esc(c.professor_name)}` : 'Mais Team'}</span></div>
                <em>${st === 'now' ? 'Agora' : st === 'done' ? 'Encerrada' : ''}</em></div>`;
        }).join('') || '<p class="sub">Sem treino nesse dia.</p>';
    }

    function renderNext() {
        const t = nowHere();
        const ticket = $('#heroNext');
        const sub = $('#live');
        const live = classes.find((c) => state(c, t) === 'now');
        if (live) {
            ticket.innerHTML = `<span class="ticket-label live">Rolando agora</span><b>${esc(MOD[live.modality])}</b><small>até ${esc(live.end_time)}${live.professor_name ? ` · Kru ${esc(live.professor_name)}` : ''}</small>`;
            sub.innerHTML = `<span class="dot"></span>Rolando agora: <strong>${esc(MOD[live.modality])}</strong> até ${esc(live.end_time)}`;
            return;
        }
        for (let i = 0; i < 8; i++) {
            const wd = (t.wd + i) % 7;
            const next = classes.filter((c) => c.weekday === wd && (i > 0 || toMin(c.start_time) > t.min)).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
            if (!next) continue;
            const when = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : DAY_LONG[wd][0].toUpperCase() + DAY_LONG[wd].slice(1);
            ticket.innerHTML = `<span class="ticket-label">Próxima aula</span><b>${esc(MOD[next.modality])}</b><small>${when} às ${esc(next.start_time)}</small>`;
            sub.innerHTML = `Próximo treino: <strong>${esc(MOD[next.modality])}</strong> · ${when.toLowerCase()} às ${esc(next.start_time)}`;
            return;
        }
        ticket.hidden = true;
        sub.textContent = 'Grade em atualização. Fale com a gente no WhatsApp.';
    }

    function applyClasses(list) {
        classes = list;
        $$('[data-when]').forEach((el) => { const txt = whenText(el.dataset.when); if (txt) el.textContent = txt; });
        renderTimeline();
        renderMobile();
        renderNext();
    }
    getJSON('/api/classes').then((list) => applyClasses(Array.isArray(list) && list.length ? list : FALLBACK)).catch(() => applyClasses(FALLBACK));
    setInterval(() => { if (classes.length) { renderTimeline(); renderMobile(); renderNext(); } }, 60000);

    // ==================== QR do ingresso ====================
    function drawQr() {
        if (!window.qrcode) return;
        const qr = window.qrcode(0, 'M');
        qr.addData(new URL('app/?cadastro', location.href.split(/[?#]/)[0]).href);
        qr.make();
        const svg = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
        ['#qrDemo', '#scanQr'].forEach((sel) => { const box = $(sel); if (box) box.innerHTML = svg; });
    }
    if (window.qrcode) drawQr(); else window.addEventListener('load', drawQr);

    // ==================== depoimentos ====================
    const voices = $$('.voice');
    let vIdx = 0;
    let vTimer = null;
    $('#vDots').innerHTML = voices.map((_, i) => `<button aria-label="Depoimento ${i + 1}" class="${i === 0 ? 'on' : ''}"></button>`).join('');
    const showVoice = (i) => {
        vIdx = (i + voices.length) % voices.length;
        voices.forEach((v, k) => v.classList.toggle('on', k === vIdx));
        $$('#vDots button').forEach((b, k) => b.classList.toggle('on', k === vIdx));
    };
    const autoplay = () => { clearInterval(vTimer); if (!reduced) vTimer = setInterval(() => showVoice(vIdx + 1), 7000); };
    $('#vPrev').addEventListener('click', () => { showVoice(vIdx - 1); autoplay(); });
    $('#vNext').addEventListener('click', () => { showVoice(vIdx + 1); autoplay(); });
    $$('#vDots button').forEach((b, i) => b.addEventListener('click', () => { showVoice(i); autoplay(); }));
    autoplay();

    // ==================== equipe ====================
    getJSON('/api/team').then((team) => {
        if (!Array.isArray(team) || !team.length) return;
        $('#teamGrid').innerHTML = team.map((p) => {
            const photo = safeUrl(p.photo_url || '');
            const initials = String(p.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
            return `<article class="coach reveal">
                <div class="coach-photo">${photo ? `<img src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy">` : `<span>${esc(initials)}</span>`}</div>
                <div class="coach-body">${p.belt ? `<span class="coach-belt">${esc(p.belt)}</span>` : ''}<h3>${esc(p.name)}</h3>${p.bio ? `<p>${esc(p.bio)}</p>` : ''}</div>
            </article>`;
        }).join('');
        $('#equipe').hidden = false;
        observeReveal($('#equipe'));
    }).catch(() => {});

    // ==================== patrocinadores ====================
    getJSON('/api/sponsors').then((list) => {
        if (!Array.isArray(list) || !list.length) return;
        $('.sponsor-slot').insertAdjacentHTML('beforebegin', list.map((s) => {
            const logo = safeUrl(s.logoUrl || '');
            const link = safeUrl(s.link || '');
            const inner = `${logo ? `<img src="${esc(logo)}" alt="${esc(s.name)}" loading="lazy">` : ''}<span>${esc(s.name)}</span>`;
            return link ? `<a class="sponsor" href="${esc(link)}" target="_blank" rel="noopener sponsored">${inner}</a>` : `<div class="sponsor">${inner}</div>`;
        }).join(''));
    }).catch(() => {});

    // ==================== galeria + lightbox ====================
    const YT = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
    const lb = $('#lightbox');
    let items = $$('.g-item img').map((img) => ({ src: img.src, title: img.alt }));
    let current = 0;
    function show(i) {
        current = (i + items.length) % items.length;
        const it = items[current];
        const cap = it.title ? `<p><b>${esc(it.title)}</b>${it.description ? ` · ${esc(it.description)}` : ''}</p>` : '';
        $('#lbBody').innerHTML = it.yt
            ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${it.yt}?autoplay=1&rel=0" title="${esc(it.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>${cap}`
            : `<img src="${esc(it.src)}" alt="${esc(it.title || '')}">${cap}`;
        $('#lbPrev').hidden = $('#lbNext').hidden = items.length < 2;
    }
    const bindGallery = () => $$('.g-item').forEach((el, i) => el.addEventListener('click', () => { if (lb.showModal) { show(i); lb.showModal(); } }));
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
    bindGallery();

    getJSON('/api/gallery').then((list) => {
        const real = (Array.isArray(list) ? list : []).map((i) => ({
            ...i, yt: i.type === 'video' ? (String(i.url || '').match(YT) || [])[1] : null, src: i.type === 'image' ? safeUrl(i.url) : '',
        })).filter((i) => i.yt || i.src);
        if (!real.length) return;
        // postagens primeiro; completa com as fotos padrão até ter 3
        items = real.concat(items).slice(0, Math.max(3, real.length));
        const ago = (iso) => {
            if (!iso) return '';
            const min = Math.round((Date.now() - new Date(`${String(iso).replace(' ', 'T')}Z`)) / 60000);
            if (min < 60) return min < 1 ? 'agora' : `há ${min} min`;
            if (min < 1440) return `há ${Math.round(min / 60)} h`;
            return `há ${Math.round(min / 1440)} d`;
        };
        $('#gallery').innerHTML = items.map((it, i) => {
            const fresh = it.created_at && Date.now() - new Date(`${String(it.created_at).replace(' ', 'T')}Z`) < 72 * 3600e3;
            return `<figure class="g-item ${i === 0 ? 'g-big' : ''}">
                <img src="${esc(it.yt ? `https://i.ytimg.com/vi/${it.yt}/hqdefault.jpg` : it.src)}" alt="${esc(it.title || '')}" loading="lazy">
                ${it.yt ? '<span class="play" aria-hidden="true"></span>' : ''}
                ${fresh ? '<span class="g-new">Novo</span>' : ''}
                ${it.title ? `<figcaption><b>${esc(it.description || it.title)}</b>${it.author || it.created_at ? `<small>${it.author ? esc(/^kru\b/i.test(it.author) ? String(it.author).split(' ').slice(0, 2).join(' ') : `Kru ${String(it.author).split(' ')[0]}`) : ''}${it.author && it.created_at ? ' · ' : ''}${it.created_at ? ago(it.created_at) : ''}</small>` : ''}</figcaption>` : ''}
            </figure>`;
        }).join('');
        bindGallery();
    }).catch(() => {});
})();
