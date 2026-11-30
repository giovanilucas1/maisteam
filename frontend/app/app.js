(() => {
    'use strict';

    // =========================================================
    // Base
    // =========================================================
    const KEY = 'maisApp';
    const CACHE_KEY = 'maisAppCache';
    const PENDING_QR = 'maisPendingQr';
    const BRAND = 'Mais Team';
    const MOD = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
    const MOD_EMOJI = { muay: '🦵', kids: '🧒', fem: '💪', spar: '⚔️' };
    const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const WEEK_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

    const $ = (sel, el = document) => el.querySelector(sel);
    const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
    const root = $('#root');

    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const initials = (name) => String(name || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
    const fmtPhone = (d) => {
        d = String(d || '');
        if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
        if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
        return d;
    };
    const maskPhone = (v) => {
        const d = v.replace(/\D/g, '').slice(0, 11);
        if (d.length > 7) return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
        if (d.length > 2) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
        return d;
    };
    const parseISO = (iso) => new Date(`${iso}T12:00:00`);
    const addDays = (iso, n) => {
        const d = parseISO(iso);
        d.setDate(d.getDate() + n);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    function dayLabel(iso, today) {
        if (iso === today) return 'Hoje';
        if (iso === addDays(today, 1)) return 'Amanhã';
        if (iso === addDays(today, -1)) return 'Ontem';
        return `${WEEK[parseISO(iso).getDay()]}, ${ddmm(iso)}`;
    }
    const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
    const isStaff = () => ['professor', 'admin'].includes(session?.user?.role);

    const ICON = {
        calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
        chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
        user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
        users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
        camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
        eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
        eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
        edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
        search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
        qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h3v3h-3"/></svg>',
        scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/></svg>',
        chev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
        wa: '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor"><path d="M13.6 2.3A7.9 7.9 0 0 0 8 0C3.6 0 .1 3.6.1 7.9c0 1.4.4 2.8 1 4L0 16l4.2-1.1c1.2.6 2.5 1 3.8 1 4.4 0 7.9-3.6 7.9-7.9 0-2.1-.8-4.1-2.3-5.6zM8 14.5c-1.2 0-2.4-.3-3.4-.9l-.2-.1-2.5.7.7-2.4-.2-.3a6.6 6.6 0 0 1-1-3.5C1.4 4.4 4.4 1.4 8 1.4c1.8 0 3.4.7 4.7 1.9a6.6 6.6 0 0 1 1.9 4.7c0 3.6-3 6.5-6.6 6.5zm3.6-4.9c-.2-.1-1.2-.6-1.4-.6-.2-.1-.3-.1-.4.1l-.6.8c-.1.1-.2.1-.4 0-.2-.1-.8-.3-1.6-1-.6-.5-1-1.2-1.1-1.4-.1-.2 0-.3.1-.4l.3-.3.2-.3v-.4l-.6-1.5c-.2-.4-.3-.3-.4-.3h-.4a.7.7 0 0 0-.5.2c-.2.2-.7.7-.7 1.7s.7 1.9.8 2c.1.1 1.4 2.1 3.4 3 .5.2.8.3 1.1.4.5.2.9.1 1.2.1.4-.1 1.2-.5 1.3-.9.2-.5.2-.9.1-.9l-.4-.3z"/></svg>',
    };

    // =========================================================
    // Sessão, cache offline e API
    // =========================================================
    // ?demo = dados de exemplo no navegador. ?demo&as=aluno|professor entra direto (usado pelos
    // celulares do site). A demonstração nunca grava no navegador, para não sobrescrever a conta real.
    const PARAMS = new URLSearchParams(location.search);
    const DEMO = location.hostname.endsWith('github.io') || PARAMS.has('demo');
    const EMBED = DEMO && PARAMS.has('as');

    let session = null;
    if (!DEMO) {
        try { session = JSON.parse(localStorage.getItem(KEY)); } catch { /* ignore */ }
        if (!session?.token) session = null;
    }

    let offlineCache = {};
    try { offlineCache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { /* ignore */ }

    function saveSession(s) {
        session = s;
        if (DEMO) return;
        try {
            if (s) localStorage.setItem(KEY, JSON.stringify(s));
            else { localStorage.removeItem(KEY); localStorage.removeItem(CACHE_KEY); offlineCache = {}; }
        } catch { /* ignore */ }
    }

    // =========================================================
    // Modo demonstração (GitHub Pages: não há servidor, então
    // a API é simulada no navegador com dados de exemplo)
    // =========================================================
    const demo = (() => {
        const GRID = {
            '07:00-08:00': ['muay', 'muay', 'muay', 'muay', 'muay'],
            '17:30-18:30': ['kids', 'fem', 'kids', 'fem', 'kids'],
            '19:00-20:30': ['muay', 'muay', 'muay', 'muay', 'spar'],
        };
        const PROFS = { muay: 'Kru Rafa', kids: 'Kru Bia', fem: 'Kru Bia', spar: 'Kru Rafa' };
        const classes = [];
        let id = 1;
        for (const [slot, mods] of Object.entries(GRID)) {
            const [start, end] = slot.split('-');
            mods.forEach((m, i) => classes.push({ id: id++, modality: m, weekday: i + 1, start_time: start, end_time: end, professor_name: PROFS[m] }));
        }
        const NAMES = ['Ana Souza', 'Bruno Lima', 'Camila Rocha', 'Diego Martins', 'Eduarda Alves', 'Felipe Costa', 'Gabriela Dias',
            'Henrique Melo', 'Isabela Nunes', 'João Pedro', 'Larissa Prado', 'Marcos Vieira', 'Natália Freitas', 'Otávio Reis'];
        const students = NAMES.map((name, i) => ({
            id: 100 + i, name, phone: `359${String(91110000 + i * 137).padStart(8, '0')}`,
            modalities: ['muay,spar', 'fem', 'muay', 'kids', 'fem,muay'][i % 5], present_30: (i * 7) % 13, present_total: 10 + i * 3,
            last_present: null,
        }));
        const pad = (n) => String(n).padStart(2, '0');
        const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
        const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
        const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
        const seed = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
        const mine = {};                          // "classId|date" -> status do usuário demo
        const rolls = {};                         // "classId|date" -> [{user_id, name, phone, status}]
        const view = (c, date) => ({ class_id: c.id, modality: c.modality, modality_name: MOD[c.modality], start_time: c.start_time, end_time: c.end_time, professor_name: c.professor_name, capacity: null, date });

        function roll(c, date) {
            const key = `${c.id}|${date}`;
            if (!rolls[key]) {
                const n = 3 + (seed(key) % 6);
                const start = seed(key + 'x') % students.length;
                const past = date < todayISO();
                rolls[key] = Array.from({ length: n }, (_, i) => students[(start + i) % students.length]).map((s, i) => ({
                    user_id: s.id, name: s.name, phone: s.phone, status: past ? (i % 5 === 4 ? 'absent' : 'present') : 'going',
                }));
            }
            return rolls[key];
        }

        const routes = {
            'GET /api/auth/me': () => ({ user: session.user }),
            'PUT /api/me': (b) => ({ user: { ...session.user, ...b, modalities: (b.modalities || []).join(',') } }),
            'POST /api/me/photo': () => { throw new Error('Envio de foto indisponível na demonstração'); },
            'PUT /api/auth/password': () => ({ message: 'ok' }),
            'GET /api/app/sessions': () => {
                const today = todayISO();
                const out = [];
                for (let i = 0; i < 7; i++) {
                    const date = addDays(today, i);
                    const wd = parseISO(date).getDay();
                    for (const c of classes.filter((x) => x.weekday === wd)) {
                        if (i === 0 && toMin(c.end_time) <= nowMin()) continue;
                        const key = `${c.id}|${date}`;
                        const base = 2 + (seed(key) % 11);
                        out.push({ ...view(c, date), started: i === 0 && toMin(c.start_time) <= nowMin(), going_count: base + (mine[key] ? 1 : 0), my_status: mine[key] || null });
                    }
                }
                return { today, sessions: out };
            },
            'POST /api/app/checkins': (b) => {
                const key = `${b.class_id}|${b.date}`;
                mine[key] = 'going';
                return { status: 'going', going_count: 3 + (seed(key) % 11) };
            },
            'DELETE /api/app/checkins': (b) => {
                const key = `${b.class_id}|${b.date}`;
                delete mine[key];
                return { status: null, going_count: 2 + (seed(key) % 11) };
            },
            'GET /api/app/history': () => {
                const today = todayISO();
                const items = [];
                for (const [key, status] of Object.entries(mine)) {
                    const [cid, date] = key.split('|');
                    const c = classes.find((x) => x.id === Number(cid));
                    items.push({ date, status, modality: c.modality, modality_name: MOD[c.modality], start_time: c.start_time, end_time: c.end_time });
                }
                for (let i = 1, n = 0; n < 12 && i < 60; i++) {
                    const date = addDays(today, -i);
                    const c = classes.find((x) => x.weekday === parseISO(date).getDay() && x.modality !== 'spar');
                    if (!c || seed(date) % 3 === 0) continue;
                    items.push({ date, status: n === 7 ? 'absent' : 'present', modality: c.modality, modality_name: MOD[c.modality], start_time: c.start_time, end_time: c.end_time });
                    n++;
                }
                items.sort((a, b) => (a.date < b.date ? 1 : -1));
                const present = items.filter((x) => x.status === 'present');
                const byMod = {};
                for (const p of present) byMod[p.modality] = (byMod[p.modality] || 0) + 1;
                return {
                    stats: { total: present.length + 11, month: present.filter((x) => x.date.slice(0, 7) === today.slice(0, 7)).length, streak_weeks: 6, absences: 1, by_modality: byMod },
                    items,
                };
            },
            'GET /api/prof/sessions': (b, q) => {
                const today = todayISO();
                const date = q.get('date') || today;
                const wd = parseISO(date).getDay();
                return {
                    date, today,
                    sessions: classes.filter((c) => c.weekday === wd).map((c) => {
                        const list = roll(c, date);
                        const counts = { going: 0, present: 0, absent: 0 };
                        list.forEach((p) => counts[p.status]++);
                        return { ...view(c, date), mine: c.professor_name === 'Kru Rafa', attendees: list.map((p) => ({ ...p })), counts };
                    }),
                };
            },
            'PUT /api/prof/attendance': (b) => {
                const c = classes.find((x) => x.id === Number(b.class_id));
                const list = roll(c, b.date);
                const i = list.findIndex((p) => p.user_id === Number(b.user_id));
                if (b.status === null) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) list[i].status = b.status;
                else { const s = students.find((x) => x.id === Number(b.user_id)); list.push({ user_id: s.id, name: s.name, phone: s.phone, status: b.status }); }
                return { ok: true, status: b.status };
            },
            'GET /api/prof/qr': (b, q) => {
                const c = classes.find((x) => x.id === Number(q.get('class_id')));
                const date = q.get('date') || todayISO();
                const step = Math.floor(Date.now() / 15000);
                return {
                    code: `DEMO${c.id}.${step}`, refresh_ms: (step + 1) * 15000 - Date.now(), session: view(c, date),
                    present: roll(c, date).filter((p) => p.status === 'present').map((p) => ({ user_id: p.user_id, name: p.name, via: null })),
                };
            },
            'POST /api/app/qr-checkin': () => {
                const today = todayISO();
                const c = classes.find((x) => x.weekday === parseISO(today).getDay()) || classes[0];
                mine[`${c.id}|${today}`] = 'present';
                return { ok: true, already: false, session: view(c, today) };
            },
            'GET /api/staff/gallery': () => [
                { id: 901, type: 'image', title: 'Sparring de sexta', description: 'Sparring de sexta! Bora que sábado tem mais 🔥', url: '../img/galeria-2.webp', active: 1, created_at: new Date(Date.now() - 3600e3).toISOString().slice(0, 19).replace('T', ' '), posted_by: 2, author: 'Kru Rafa' },
                { id: 902, type: 'image', title: 'Turma da manhã', description: 'Turma da manhã voando 🦵', url: '../img/galeria-1.webp', active: 1, created_at: new Date(Date.now() - 86400e3).toISOString().slice(0, 19).replace('T', ' '), posted_by: 2, author: 'Kru Rafa' },
            ],
            'GET /api/settings': () => ({ images: { hero: '', muay: '', kids: '', fem: '' } }),
            'GET /api/admin/classes': () => classes.map((c) => ({ ...c, capacity: null, active: 1, professor_id: c.professor_name === 'Kru Rafa' ? 2 : 3 })),
            'GET /api/staff/professors': () => [{ id: 2, name: 'Kru Rafa' }, { id: 3, name: 'Kru Bia' }],
            'GET /api/prof/students': (b, q) => {
                const term = (q.get('q') || '').toLowerCase();
                return students.filter((s) => !term || s.name.toLowerCase().includes(term) || s.phone.includes(term.replace(/\D/g, '') || '§'));
            },
        };

        return async function demoApi(path, method, body) {
            await new Promise((r) => setTimeout(r, 180)); // simula a rede
            const url = new URL(path, location.href);
            const handler = routes[`${method} ${url.pathname.replace(/^.*(\/api\/)/, '/api/')}`];
            if (!handler) throw new Error('Indisponível na demonstração');
            return JSON.parse(JSON.stringify(handler(body || {}, url.searchParams)));
        };
    })();

    function demoUser(role, name) {
        return role === 'professor'
            ? { id: 2, username: '35977776666', role: 'professor', name: 'Kru Rafa', phone: '35977776666', modalities: 'muay,spar', belt: 'Kruang preto', bio: '' }
            : { id: 1, username: '35922223333', role: 'aluno', name: name || 'Visitante', phone: '35922223333', modalities: 'muay' };
    }
    function demoLogin(role, name) {
        saveSession({ token: 'demo', user: demoUser(role, name) });
        if (pendingQr()) setTimeout(() => qrCheckin(pendingQr()), 300);
        toast(role === 'professor' ? 'Modo professor (demonstração) 📋' : 'Modo aluno (demonstração) 🦵');
        go('');
    }
    // vitrine do site: entra direto, sem aviso
    if (EMBED) {
        session = { token: 'demo', user: demoUser(PARAMS.get('as') === 'professor' ? 'professor' : 'aluno', 'Lucas Andrade') };
        document.documentElement.classList.add('embed');
    }

    async function api(path, { method = 'GET', body, form } = {}) {
        if (DEMO) {
            if (form) throw new Error('Envio de arquivos indisponível na demonstração');
            return demo(path, method, body);
        }
        const headers = {};
        if (session?.token) headers.Authorization = `Bearer ${session.token}`;
        let payload;
        if (form) payload = form;
        else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

        let res;
        try {
            res = await fetch(path, { method, headers, body: payload });
        } catch {
            if (method === 'GET' && offlineCache[path]) return { ...offlineCache[path], __offline: true };
            throw new Error('Sem conexão com a internet');
        }
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && session) {
            saveSession(null);
            toast('Sua sessão expirou. Entre de novo.', 'err');
            go('');
            throw new Error(data.message || 'Sessão expirada');
        }
        if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
        if (method === 'GET') {
            offlineCache[path] = data;
            try { localStorage.setItem(CACHE_KEY, JSON.stringify(offlineCache)); } catch { /* cheio */ }
        }
        return data;
    }

    // =========================================================
    // UI: toast, sheet, confete
    // =========================================================
    function toast(msg, type = 'ok') {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = msg;
        $('#toasts').appendChild(el);
        setTimeout(() => el.remove(), type === 'err' ? 4500 : 2800);
    }

    function openSheet(html, onMount) {
        const sheet = $('#sheet');
        sheet.innerHTML = `<div class="grip"></div>${html}`;
        sheet.hidden = false;
        $('#sheetBackdrop').hidden = false;
        onMount?.(sheet);
    }
    function closeSheet() {
        $('#sheet').hidden = true;
        $('#sheetBackdrop').hidden = true;
        $('#sheet').innerHTML = '';
    }
    $('#sheetBackdrop').addEventListener('click', closeSheet);

    function confetti(fromEl) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const r = fromEl.getBoundingClientRect();
        const colors = ['#D8282A', '#C09048', '#E4C17F', '#3FCF7E', '#ffffff'];
        for (let i = 0; i < 26; i++) {
            const p = document.createElement('i');
            p.className = 'confetti';
            p.style.background = colors[i % colors.length];
            p.style.left = `${r.left + r.width / 2}px`;
            p.style.top = `${r.top + r.height / 2}px`;
            document.body.appendChild(p);
            const angle = Math.random() * Math.PI * 2;
            const dist = 60 + Math.random() * 90;
            p.animate([
                { transform: 'translate(0,0) rotate(0)', opacity: 1 },
                { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 40}px) rotate(${Math.random() * 540}deg)`, opacity: 0 },
            ], { duration: 700 + Math.random() * 400, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => p.remove();
        }
        navigator.vibrate?.(30);
    }

    async function withBtn(btn, fn) {
        const html = btn.innerHTML;
        btn.disabled = true;
        try { await fn(); } catch (e) { if (!e.shown) toast(e.message, 'err'); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = html; } }
    }

    // =========================================================
    // Instalação (PWA)
    // =========================================================
    let installPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; refreshInstall(); });
    window.addEventListener('appinstalled', () => { installPrompt = null; refreshInstall(); toast('App instalado! 🔥'); });
    const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

    function installCard() {
        if (isStandalone() || EMBED) return '';
        if (installPrompt) {
            return `<div class="install-card"><img src="icons/icon-192.png" alt=""><div><b>Instale o app</b><span>Abra direto da tela inicial, como um app.</span></div>
                    <button class="btn btn-primary btn-sm" data-install>Instalar</button></div>`;
        }
        if (isIOS()) {
            return `<div class="install-card"><img src="icons/icon-192.png" alt=""><div><b>Instale no iPhone</b>
                    <span>Toque em <b>Compartilhar</b> ⬆️ e depois em <b>Adicionar à Tela de Início</b>.</span></div></div>`;
        }
        return '';
    }
    function refreshInstall() { $$('[data-install-slot]').forEach((el) => { el.innerHTML = installCard(); }); }
    document.addEventListener('click', async (e) => {
        if (!e.target.closest('[data-install]') || !installPrompt) return;
        installPrompt.prompt();
        await installPrompt.userChoice;
        installPrompt = null;
        refreshInstall();
    });

    // =========================================================
    // Roteamento
    // =========================================================
    const ROUTES_ALUNO = [
        { id: 'aulas', label: 'Aulas', icon: 'calendar', view: viewAulas },
        { id: 'evolucao', label: 'Evolução', icon: 'chart', view: viewEvolucao },
        { id: 'perfil', label: 'Perfil', icon: 'user', view: viewPerfil },
    ];
    const ROUTES_STAFF = [
        { id: 'chamada', label: 'Chamada', icon: 'check', view: viewChamada },
        { id: 'alunos', label: 'Alunos', icon: 'users', view: viewAlunos },
        { id: 'site', label: 'Site', icon: 'image', view: viewSite },
        { id: 'perfil', label: 'Perfil', icon: 'user', view: viewPerfil },
    ];

    function go(hash) {
        if (location.hash.slice(1) === hash) render();
        else location.hash = hash;
    }
    window.addEventListener('hashchange', render);

    function render() {
        closeSheet();
        if (!session) return renderAuth(new URLSearchParams(location.search).has('cadastro') ? 'register' : 'login');
        const routes = isStaff() ? ROUTES_STAFF : ROUTES_ALUNO;
        const id = location.hash.slice(1);
        const route = routes.find((r) => r.id === id) || routes[0];
        const roleName = { admin: 'Admin', professor: 'Professor', aluno: 'Aluno' }[session.user.role];

        root.innerHTML = `
            <div class="shell">
                <header class="topbar">
                    <a class="brand" href="../" title="Ir para o site"><img src="icons/icon-192.png" alt=""><b>MAIS <span>TEAM</span></b></a>
                    <span class="role-pill">${DEMO && !EMBED ? `Demo · ${roleName}` : roleName}</span>
                </header>
                <main id="view"></main>
            </div>
            <nav class="bottom-nav" aria-label="Navegação"><div class="inner">
                ${routes.map((r) => `<a href="#${r.id}" class="${r === route ? 'active' : ''}" ${r === route ? 'aria-current="page"' : ''}>${ICON[r.icon]}${r.label}</a>`).join('')}
            </div></nav>`;
        window.scrollTo(0, 0);
        route.view($('#view'));
    }

    // =========================================================
    // Login / cadastro
    // =========================================================
    function renderAuth(mode = 'login') {
        root.innerHTML = `
            <div class="auth">
                <img class="auth-logo" src="icons/icon-192.png" alt="${BRAND}">
                <h1>Área do <span class="accent">aluno</span></h1>
                <p class="lead">Confirme presença nos treinos e acompanhe sua evolução.</p>
                ${pendingQr() ? '<div class="qr-pending">📷 Entre na sua conta para registrar a presença do QR que você escaneou.</div>' : ''}
                ${DEMO ? `<div class="demo-box">
                    <b>🎬 Versão de demonstração</b>
                    <span>Os dados são de exemplo. Escolha como quer ver o app:</span>
                    <div class="demo-actions">
                        <button class="btn btn-primary" data-demo="aluno">🦵 Entrar como aluno</button>
                        <button class="btn btn-ghost" data-demo="professor">📋 Entrar como professor</button>
                    </div>
                </div>` : ''}
                <div class="tabs" role="tablist">
                    <button class="${mode === 'login' ? 'on' : ''}" data-mode="login" role="tab">Entrar</button>
                    <button class="${mode === 'register' ? 'on' : ''}" data-mode="register" role="tab">Criar conta</button>
                </div>
                <div id="authError" class="form-error" hidden></div>
                ${mode === 'login' ? `
                <form id="authForm" novalidate>
                    <div class="field"><label for="u">Celular (ou usuário)</label>
                        <input class="input" id="u" autocomplete="username" inputmode="tel" placeholder="(35) 99999-9999" required></div>
                    <div class="field"><label for="p">Senha</label>
                        <input class="input" id="p" type="password" autocomplete="current-password" required></div>
                    <button class="btn btn-primary btn-block" type="submit">Entrar</button>
                    <p class="hint" style="text-align:center;margin-top:1rem">Esqueceu a senha? Fale com seu professor.</p>
                </form>` : `
                <form id="authForm" novalidate>
                    <div class="field"><label for="n">Nome completo</label>
                        <input class="input" id="n" autocomplete="name" required></div>
                    <div class="field"><label for="ph">Celular (WhatsApp)</label>
                        <input class="input" id="ph" type="tel" inputmode="numeric" autocomplete="tel" placeholder="(35) 99999-9999" required></div>
                    <div class="field"><label for="em">E-mail <span style="text-transform:none;letter-spacing:0">(opcional)</span></label>
                        <input class="input" id="em" type="email" autocomplete="email"></div>
                    <div class="field"><span class="label">O que você treina?</span>
                        <div class="chips" id="mods">${Object.entries(MOD).map(([k, v]) => `<button type="button" class="chip mod-${k}" data-mod="${k}"><span class="dot" style="background:var(--c-${k})"></span>${v}</button>`).join('')}</div></div>
                    <div class="field"><label for="pw">Crie uma senha</label>
                        <input class="input" id="pw" type="password" autocomplete="new-password" minlength="6" required>
                        <p class="hint">Mínimo de 6 caracteres.</p></div>
                    <label class="check field"><input type="checkbox" id="acc"> Tenho 14 anos ou mais, ou tenho autorização dos meus responsáveis.</label>
                    <button class="btn btn-primary btn-block" type="submit">Criar minha conta</button>
                </form>`}
                <p class="back"><a href="../">← Voltar para o site</a></p>
            </div>`;

        $$('[data-mode]').forEach((b) => b.addEventListener('click', () => renderAuth(b.dataset.mode)));
        $$('[data-demo]').forEach((b) => b.addEventListener('click', () => demoLogin(b.dataset.demo)));
        const err = (m) => { const e = $('#authError'); e.textContent = m; e.hidden = !m; };
        const ph = $('#ph');
        if (ph) ph.addEventListener('input', () => { ph.value = maskPhone(ph.value); });
        $$('#mods .chip').forEach((c) => c.addEventListener('click', () => c.classList.toggle('on')));

        $('#authForm').addEventListener('submit', (e) => {
            e.preventDefault();
            if (DEMO) return demoLogin('aluno', $('#n')?.value.trim());
            err('');
            const btn = e.target.querySelector('[type=submit]');
            withBtn(btn, async () => {
                btn.textContent = 'Aguarde...';
                let data;
                if (mode === 'login') {
                    data = await api('/api/auth/login', { method: 'POST', body: { username: $('#u').value, password: $('#p').value } })
                        .catch((x) => { err(x.message); throw Object.assign(x, { shown: true }); });
                } else {
                    data = await api('/api/auth/register', {
                        method: 'POST',
                        body: {
                            name: $('#n').value, phone: ph.value, email: $('#em').value, password: $('#pw').value,
                            accept: $('#acc').checked, modalities: $$('#mods .chip.on').map((c) => c.dataset.mod),
                        },
                    }).catch((x) => { err(x.message); throw Object.assign(x, { shown: true }); });
                }
                saveSession({ token: data.token, user: data.user });
                const qrAfterLogin = pendingQr();
                if (qrAfterLogin) setTimeout(() => qrCheckin(qrAfterLogin), 300);
                toast(mode === 'login' ? `Bem-vindo de volta, ${firstName(data.user.name)}! 👊` : 'Conta criada! Bora treinar 🔥');
                go('');
            }).catch(() => {});
        });
    }

    // =========================================================
    // ALUNO — Aulas
    // =========================================================
    let modFilter = 'all';

    async function viewAulas(view) {
        view.innerHTML = `<div class="skeleton" style="height:180px"></div><div class="skeleton"></div><div class="skeleton"></div>`;
        let data, hist;
        try {
            [data, hist] = await Promise.all([api('/api/app/sessions'), api('/api/app/history').catch(() => null)]);
        } catch (e) {
            view.innerHTML = `<div class="empty"><b>Ops</b>${esc(e.message)}</div>`;
            return;
        }
        const { today, sessions } = data;

        const draw = () => {
            const next = sessions.find((s) => s.my_status === 'going' || s.my_status === 'present') || sessions[0];
            const mods = [...new Set(sessions.map((s) => s.modality))];
            const list = sessions.filter((s) => modFilter === 'all' || s.modality === modFilter);
            const byDay = {};
            for (const s of list) (byDay[s.date] ||= []).push(s);
            const st = hist?.stats;

            view.innerHTML = `
                <div class="hello"><small>${greeting()}</small><b>${esc(firstName(session.user.name))}</b></div>
                <button class="scan-cta" data-scan>${ICON.scan}<span><b>Cheguei! Escanear QR</b><small>Aponte para o QR da aula e sua presença é marcada na hora</small></span></button>
                ${next ? nextCard(next, today) : ''}
                ${st ? `<div class="stat-row">
                    <div class="stat"><b>${st.total}</b><span>Treinos</span></div>
                    <div class="stat"><b>${st.month}</b><span>Este mês</span></div>
                    <div class="stat hot"><b>${st.streak_weeks}</b><span>Semanas seguidas</span></div>
                </div>` : ''}
                <div data-install-slot style="margin-top:1rem">${installCard()}</div>
                <div class="section-label">Próximos 7 dias</div>
                <div class="chips" style="margin-bottom:0.5rem">
                    <button class="chip ${modFilter === 'all' ? 'on' : ''}" data-filter="all">Todas</button>
                    ${mods.map((m) => `<button class="chip ${modFilter === m ? 'on' : ''}" data-filter="${m}"><span class="dot" style="background:var(--c-${m})"></span>${MOD[m]}</button>`).join('')}
                </div>
                ${Object.keys(byDay).length ? Object.entries(byDay).map(([date, items]) => `
                    <div class="section-label ${date === today ? 'today' : ''}">${dayLabel(date, today)}</div>
                    ${items.map((s, i) => classCard(s, i)).join('')}`).join('')
                    : '<div class="empty"><b>Sem aulas</b>Nenhuma aula dessa modalidade nos próximos dias.</div>'}
                ${data.__offline ? '<p class="hint" style="text-align:center;margin-top:1rem">Mostrando dados salvos (sem internet).</p>' : ''}`;

            $$('[data-filter]', view).forEach((b) => b.addEventListener('click', () => { modFilter = b.dataset.filter; draw(); }));
            $('[data-go]', view).forEach((b) => b.addEventListener('click', () => toggleGoing(b)));
            $('[data-scan]', view)?.addEventListener('click', openScanner);
        };

        async function toggleGoing(btn) {
            const s = sessions.find((x) => x.class_id === Number(btn.dataset.go) && x.date === btn.dataset.date);
            if (!s) return;
            if (s.my_status === 'going') {
                if (s.started) return toast('A aula já começou, não dá para desistir agora', 'err');
                if (!confirm(`Desistir de ${s.modality_name} (${dayLabel(s.date, today).toLowerCase()} às ${s.start_time})?`)) return;
                await withBtn(btn, async () => {
                    const r = await api('/api/app/checkins', { method: 'DELETE', body: { class_id: s.class_id, date: s.date } });
                    Object.assign(s, { my_status: r.status, going_count: r.going_count });
                    toast('Presença cancelada');
                    draw();
                });
                return;
            }
            await withBtn(btn, async () => {
                const r = await api('/api/app/checkins', { method: 'POST', body: { class_id: s.class_id, date: s.date } });
                Object.assign(s, { my_status: r.status, going_count: r.going_count });
                confetti(btn);
                toast(['Fechado! Te esperamos no ringue 🥊', 'Confirmado! Bora suar 🔥', 'É isso! Vaga garantida 💪'][Math.floor(Math.random() * 3)]);
                draw();
            });
        }

        draw();
    }

    function startsIn(s, today) {
        const [h, m] = s.start_time.split(':').map(Number);
        const start = parseISO(s.date);
        start.setHours(h, m, 0, 0);
        const diff = Math.round((start - Date.now()) / 60000);
        if (s.started || diff <= 0) return '<span class="live-tag">Rolando agora</span>';
        if (diff < 60) return `Começa em ${diff} min`;
        if (s.date === today) return `Começa em ${Math.floor(diff / 60)}h${String(diff % 60).padStart(2, '0')}`;
        return `${dayLabel(s.date, today) === 'Amanhã' ? 'Amanhã' : WEEK_LONG[parseISO(s.date).getDay()]} às ${s.start_time}`;
    }

    function nextCard(s, today) {
        const confirmed = s.my_status === 'going' || s.my_status === 'present';
        return `<div class="next-card">
            <span class="kicker">${confirmed ? 'Seu próximo treino' : 'Próxima aula'}</span>
            <h2>${esc(s.modality_name)}</h2>
            <p>${dayLabel(s.date, today)} · ${s.start_time} – ${s.end_time}${s.professor_name ? ` · ${esc(s.professor_name)}` : ''}</p>
            <span class="countdown">${startsIn(s, today)}</span>
        </div>`;
    }

    function classCard(s, i) {
        let action;
        if (s.my_status === 'present') action = '<span class="badge ok">Presente ✓</span>';
        else if (s.my_status === 'absent') action = '<span class="badge bad">Faltou</span>';
        else if (s.my_status === 'going') action = `<button class="btn btn-ok btn-sm go-btn" data-go="${s.class_id}" data-date="${s.date}">Vou ✓</button>`;
        else if (s.capacity && s.going_count >= s.capacity) action = '<button class="btn btn-ghost btn-sm go-btn" disabled>Lotada</button>';
        else action = `<button class="btn btn-primary btn-sm go-btn" data-go="${s.class_id}" data-date="${s.date}">${s.started ? 'Tô indo!' : 'Vou!'}</button>`;

        const dots = Math.min(s.going_count, 4);
        return `<article class="class-card mod-${s.modality} ${s.my_status === 'going' ? 'going' : ''}" style="animation-delay:${i * 40}ms">
            <div class="class-time"><b>${s.start_time}</b><span>até ${s.end_time}</span></div>
            <div class="class-info">
                <h3>${esc(s.modality_name)}</h3>
                ${s.started ? '<span class="live-tag">Rolando agora</span>' : `<p>${s.professor_name ? `Prof. ${esc(s.professor_name)}` : BRAND}</p>`}
                <span class="going-count">${dots ? `<span class="avatars">${'<i></i>'.repeat(dots)}</span>` : ''}
                    ${s.going_count ? `${s.going_count} ${s.going_count === 1 ? 'vai' : 'vão'}` : 'Seja o primeiro'}${s.capacity ? ` · ${s.capacity} vagas` : ''}</span>
            </div>
            ${action}
        </article>`;
    }

    // =========================================================
    // ALUNO — Evolução
    // =========================================================
    async function viewEvolucao(view) {
        view.innerHTML = `<div class="skeleton" style="height:120px"></div><div class="skeleton"></div>`;
        let h;
        try { h = await api('/api/app/history'); } catch (e) { view.innerHTML = `<div class="empty"><b>Ops</b>${esc(e.message)}</div>`; return; }
        const st = h.stats;
        const max = Math.max(1, ...Object.values(st.by_modality));
        const motto = st.streak_weeks >= 4 ? 'Máquina! Constância é o que separa os bons dos grandes. 🏆'
            : st.streak_weeks >= 1 ? 'Sequência ativa. Não deixa o fogo apagar! 🔥'
                : st.total ? 'Bora voltar pro treino essa semana? 💪' : 'Seu primeiro treino vai aparecer aqui. Bora começar! 🦵';

        view.innerHTML = `
            <h1 class="page-title">Sua <span class="accent">evolução</span></h1>
            <p class="page-sub">${motto}</p>
            <div class="stat-row">
                <div class="stat"><b>${st.total}</b><span>Treinos</span></div>
                <div class="stat"><b>${st.month}</b><span>Este mês</span></div>
                <div class="stat hot"><b>${st.streak_weeks}</b><span>Semanas seguidas</span></div>
            </div>
            ${Object.keys(st.by_modality).length ? `
            <div class="section-label">Por modalidade</div>
            <div class="bars">${Object.entries(st.by_modality).sort((a, b) => b[1] - a[1]).map(([m, n]) => `
                <div class="bar-row mod-${m}"><span>${MOD[m] || m}</span><div class="bar-track"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div><span>${n}</span></div>`).join('')}
            </div>` : ''}
            <div class="section-label">Histórico</div>
            ${h.items.length ? h.items.map((it) => `
                <div class="timeline-item">
                    <span class="mark ${it.status}">${it.status === 'present' ? '✓' : it.status === 'absent' ? '✗' : '•'}</span>
                    <div><b>${esc(it.modality_name)}</b><div class="hint" style="margin:0">${WEEK[parseISO(it.date).getDay()]}, ${ddmm(it.date)} · ${it.start_time}</div></div>
                    <span class="badge ${it.status === 'present' ? 'ok' : it.status === 'absent' ? 'bad' : 'hot'}">${{ present: 'Presente', absent: 'Faltou', going: 'Confirmado' }[it.status]}</span>
                </div>`).join('') : '<div class="empty"><b>Nada ainda</b>Confirme presença numa aula na aba Aulas.</div>'}
            ${st.absences ? `<p class="hint" style="margin-top:1rem">${st.absences} falta(s) registrada(s) pelo professor.</p>` : ''}`;
    }

    // =========================================================
    // PROFESSOR — Chamada
    // =========================================================
    let rollDate = null;
    const openRolls = new Set();

    async function viewChamada(view) {
        view.innerHTML = `<h1 class="page-title">Chamada <span class="accent">da turma</span></h1><div class="skeleton"></div><div class="skeleton"></div>`;
        let data;
        const firstLoad = !rollDate;
        try {
            data = await api(`/api/prof/sessions${rollDate ? `?date=${rollDate}` : ''}`);
            // ao abrir a chamada num dia sem treino (ex: domingo), pula para o próximo dia com aula
            for (let i = 1; firstLoad && !data.sessions.length && i <= 6; i++) {
                data = await api(`/api/prof/sessions?date=${addDays(data.today, i)}`);
            }
        } catch (e) {
            view.innerHTML = `<div class="empty"><b>Ops</b>${esc(e.message)}</div>`; return;
        }
        rollDate = data.date;
        const { today } = data;
        const canMark = rollDate <= today;
        if (!openRolls.size) {
            // abre a minha aula (ou a primeira) por padrão
            const first = data.sessions.find((s) => s.mine) || data.sessions[0];
            if (first) openRolls.add(`${rollDate}:${first.class_id}`);
        }

        const days = [];
        for (let i = -7; i <= 7; i++) days.push(addDays(today, i));

        const draw = () => {
            view.innerHTML = `
                <h1 class="page-title">Chamada <span class="accent">da turma</span></h1>
                <p class="page-sub">${dayLabel(rollDate, today)} · ${WEEK_LONG[parseISO(rollDate).getDay()]}, ${ddmm(rollDate)}</p>
                <div class="date-strip" id="strip">${days.map((d) => `
                    <button class="day-pill ${d === rollDate ? 'on' : ''} ${d === today ? 'today' : ''}" data-day="${d}">
                        <small>${d === today ? 'Hoje' : WEEK[parseISO(d).getDay()]}</small><b>${d.slice(8, 10)}</b></button>`).join('')}</div>
                ${data.sessions.length ? data.sessions.map((s, i) => rollCard(s, i, canMark, today)).join('')
                    : '<div class="empty"><b>Sem aula</b>Não tem treino nesse dia.</div>'}`;

            $('#strip .on', view)?.scrollIntoView({ inline: 'center', block: 'nearest' });
            $$('[data-day]', view).forEach((b) => b.addEventListener('click', () => { rollDate = b.dataset.day; openRolls.clear(); viewChamada(view); }));
            $$('.roll-head', view).forEach((h) => h.addEventListener('click', () => {
                const key = h.dataset.key;
                openRolls.has(key) ? openRolls.delete(key) : openRolls.add(key);
                h.parentElement.classList.toggle('open');
                h.nextElementSibling.hidden = !openRolls.has(key);
            }));
            $$('[data-mark]', view).forEach((b) => b.addEventListener('click', () => mark(b)));
            $$('[data-all]', view).forEach((b) => b.addEventListener('click', () => markAll(b)));
            $('[data-add]', view).forEach((b) => b.addEventListener('click', () => addStudent(Number(b.dataset.add))));
            $('[data-qr]', view).forEach((b) => b.addEventListener('click', () => {
                openQrScreen(findSession(Number(b.dataset.qr)), () => { if (location.hash.slice(1) !== 'perfil') viewChamada(view); });
            }));
        };

        function findSession(id) { return data.sessions.find((s) => s.class_id === id); }
        function recount(s) {
            s.counts = { going: 0, present: 0, absent: 0 };
            for (const p of s.attendees) s.counts[p.status]++;
        }

        async function setStatus(s, userId, status) {
            await api('/api/prof/attendance', { method: 'PUT', body: { class_id: s.class_id, date: rollDate, user_id: userId, status } });
            const p = s.attendees.find((a) => a.user_id === userId);
            if (status === null) s.attendees = s.attendees.filter((a) => a.user_id !== userId);
            else if (p) p.status = status;
            recount(s);
        }

        async function mark(btn) {
            const s = findSession(Number(btn.dataset.cls));
            const userId = Number(btn.dataset.user);
            const p = s.attendees.find((a) => a.user_id === userId);
            let status = btn.dataset.mark;
            if (status !== 'remove' && p.status === status) status = 'going'; // clicar de novo desfaz
            if (status === 'remove') status = null;
            try { await setStatus(s, userId, status); navigator.vibrate?.(15); draw(); } catch (e) { toast(e.message, 'err'); }
        }

        async function markAll(btn) {
            const s = findSession(Number(btn.dataset.all));
            const pending = s.attendees.filter((a) => a.status === 'going');
            await withBtn(btn, async () => {
                for (const p of pending) await setStatus(s, p.user_id, 'present');
                toast(`${pending.length} presença(s) marcada(s) ✓`);
                draw();
            });
        }

        function addStudent(classId) {
            const s = findSession(classId);
            openSheet(`<h3>Adicionar aluno</h3>
                <div class="search">${ICON.search}<input class="input" id="q" placeholder="Buscar por nome ou celular" autocomplete="off"></div>
                <div id="results"><p class="hint">Digite para buscar.</p></div>`, (sheet) => {
                const q = $('#q', sheet);
                let t;
                const search = async () => {
                    const box = $('#results', sheet);
                    try {
                        const rows = await api(`/api/prof/students?q=${encodeURIComponent(q.value)}`);
                        const already = new Set(s.attendees.map((a) => a.user_id));
                        box.innerHTML = rows.length ? rows.map((r) => `
                            <div class="person"><div class="avatar">${esc(initials(r.name))}</div>
                                <div class="who"><b>${esc(r.name)}</b><span>${fmtPhone(r.phone)}</span></div>
                                ${already.has(r.id) ? '<span class="badge ok">Na lista</span>' : `<button class="btn btn-primary btn-sm" data-pick="${r.id}" data-name="${esc(r.name)}">Adicionar</button>`}
                            </div>`).join('') : '<p class="hint">Nenhum aluno encontrado.</p>';
                        $$('[data-pick]', box).forEach((b) => b.addEventListener('click', () => withBtn(b, async () => {
                            const status = canMark ? 'present' : 'going';
                            await api('/api/prof/attendance', { method: 'PUT', body: { class_id: s.class_id, date: rollDate, user_id: Number(b.dataset.pick), status } });
                            s.attendees.push({ user_id: Number(b.dataset.pick), name: b.dataset.name, phone: '', status });
                            s.attendees.sort((a, c) => a.name.localeCompare(c.name));
                            recount(s);
                            closeSheet();
                            toast(`${firstName(b.dataset.name)} adicionado ✓`);
                            draw();
                        })));
                    } catch (e) { box.innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
                };
                q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(search, 250); });
                search();
                q.focus();
            });
        }

        draw();
    }

    function rollCard(s, i, canMark, today) {
        const key = `${s.date}:${s.class_id}`;
        const open = openRolls.has(key);
        const people = s.attendees.map((p) => `
            <div class="person">
                <div class="avatar">${esc(initials(p.name))}</div>
                <div class="who"><b>${esc(p.name)}</b><span>${{ going: 'Confirmou presença', present: p.via === 'qr' ? 'Presente · via QR 📷' : 'Presente', absent: 'Faltou' }[p.status]}</span></div>
                ${canMark ? `<div class="seg" role="group" aria-label="Presença de ${esc(p.name)}">
                    <button class="p ${p.status === 'present' ? 'on' : ''}" data-mark="present" data-cls="${s.class_id}" data-user="${p.user_id}" aria-label="Presente">✓</button>
                    <button class="a ${p.status === 'absent' ? 'on' : ''}" data-mark="absent" data-cls="${s.class_id}" data-user="${p.user_id}" aria-label="Faltou">✗</button>
                </div>` : `<button class="icon-btn" data-mark="remove" data-cls="${s.class_id}" data-user="${p.user_id}" aria-label="Tirar da lista">✕</button>`}
            </div>`).join('');

        return `<section class="roll mod-${s.modality} ${s.mine ? 'mine' : ''} ${open ? 'open' : ''}" style="animation-delay:${i * 50}ms">
            <div class="roll-head" data-key="${key}">
                <div class="class-time"><b>${s.start_time}</b><span>até ${s.end_time}</span></div>
                <div class="class-info">
                    <h3>${MOD_EMOJI[s.modality] || ''} ${esc(s.modality_name)} ${s.mine ? '<span class="badge hot">Sua turma</span>' : ''}</h3>
                    <div class="roll-counts">
                        <span class="badge hot">${s.counts.going} confirmado${s.counts.going === 1 ? '' : 's'}</span>
                        ${s.counts.present ? `<span class="badge ok">${s.counts.present} presente${s.counts.present === 1 ? '' : 's'}</span>` : ''}
                        ${s.counts.absent ? `<span class="badge bad">${s.counts.absent} falta${s.counts.absent === 1 ? '' : 's'}</span>` : ''}
                    </div>
                </div>
                <span class="chev">${ICON.chev}</span>
            </div>
            <div class="roll-body" ${open ? '' : 'hidden'}>
                ${people || '<p class="hint" style="padding:0.6rem 0">Ninguém confirmou ainda.</p>'}
                <div class="roll-actions">
                    ${s.date === today ? `<button class="btn btn-primary btn-sm" data-qr="${s.class_id}">${ICON.qr} Mostrar QR da aula</button>` : ''}
                    ${canMark && s.counts.going ? `<button class="btn btn-ok btn-sm" data-all="${s.class_id}">✓ Todos confirmados vieram</button>` : ''}
                    <button class="btn btn-ghost btn-sm" data-add="${s.class_id}">+ Adicionar aluno</button>
                </div>
            </div>
        </section>`;
    }

    // =========================================================
    // PROFESSOR — Alunos
    // =========================================================
    async function viewAlunos(view) {
        view.innerHTML = `
            <h1 class="page-title">Alunos <span class="accent">da academia</span></h1>
            <p class="page-sub" id="count">&nbsp;</p>
            <div class="search">${ICON.search}<input class="input" id="q" placeholder="Buscar por nome ou celular" autocomplete="off"></div>
            <div id="list"><div class="skeleton"></div><div class="skeleton"></div></div>`;
        const q = $('#q', view);
        let t;
        const load = async () => {
            const list = $('#list', view);
            try {
                const rows = await api(`/api/prof/students?q=${encodeURIComponent(q.value)}`);
                if (!q.value) $('#count', view).textContent = `${rows.length} aluno${rows.length === 1 ? '' : 's'} ativo${rows.length === 1 ? '' : 's'}`;
                list.innerHTML = rows.length ? rows.map((r) => {
                    const mods = String(r.modalities || '').split(',').filter(Boolean).map((m) => MOD[m]).join(' · ');
                    const heat = r.present_30 >= 8 ? 'ok' : r.present_30 >= 3 ? 'hot' : '';
                    return `<div class="person">
                        <div class="avatar">${esc(initials(r.name))}</div>
                        <div class="who"><b>${esc(r.name)}</b>
                            <span>${mods || 'Sem modalidade'}${r.last_present ? ` · último treino ${ddmm(r.last_present)}` : ''}</span></div>
                        <span class="badge ${heat}" title="Presenças nos últimos 30 dias">${r.present_30}/30d</span>
                        ${r.phone ? `<a class="icon-btn" href="https://wa.me/55${r.phone}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(r.name)}" style="color:#25D366">${ICON.wa}</a>` : ''}
                    </div>`;
                }).join('') : '<div class="empty"><b>Ninguém</b>Nenhum aluno encontrado.</div>';
            } catch (e) { list.innerHTML = `<div class="empty"><b>Ops</b>${esc(e.message)}</div>`; }
        };
        q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 250); });
        load();
    }

    // =========================================================
    // PROFESSOR — Site (postar fotos, trocar fotos do site, grade de treinos)
    // =========================================================
    const SLOTS = [
        { id: 'hero', label: 'Capa do site', def: '../img/hero.webp' },
        { id: 'muay', label: 'Turma Muay Thai', def: '../img/turma-muay.webp' },
        { id: 'kids', label: 'Turma Kids', def: '../img/turma-kids.webp' },
        { id: 'fem', label: 'Turma Feminino', def: '../img/turma-fem.webp' },
    ];
    const WEEK_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const ago = (iso) => {
        if (!iso) return '';
        const d = new Date(`${iso.replace(' ', 'T')}Z`);
        const min = Math.round((Date.now() - d) / 60000);
        if (min < 1) return 'agora';
        if (min < 60) return `há ${min} min`;
        if (min < 1440) return `há ${Math.round(min / 60)} h`;
        return `há ${Math.round(min / 1440)} d`;
    };

    /** Diminui a foto do celular (que chega a 10 MB) antes de enviar: máx. 1600 px, JPEG. */
    async function shrinkPhoto(file, max = 1600) {
        try {
            const bmp = await createImageBitmap(file);
            const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
            const c = document.createElement('canvas');
            c.width = Math.round(bmp.width * s);
            c.height = Math.round(bmp.height * s);
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
            return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
        } catch { return file; }
    }
    const pickPhoto = () => new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = () => resolve(input.files[0] || null);
        input.click();
    });

    async function viewSite(view) {
        view.innerHTML = `<h1 class="page-title">Seu site <span class="accent">ao vivo</span></h1><div class="skeleton" style="height:150px"></div><div class="skeleton"></div>`;
        let posts = [];
        let images = {};
        let classes = [];
        let profs = [];
        try {
            const [g, s, c, p] = await Promise.all([
                api('/api/staff/gallery'), api('/api/settings'), api('/api/admin/classes'), api('/api/staff/professors').catch(() => []),
            ]);
            posts = g; images = s.images || {}; classes = c; profs = p;
        } catch (e) {
            view.innerHTML = `<div class="empty"><b>Ops</b>${esc(e.message)}</div>`;
            return;
        }

        const draw = () => {
            const byDay = {};
            for (const c of classes) (byDay[c.weekday] ||= []).push(c);
            view.innerHTML = `
                <h1 class="page-title">Seu site <span class="accent">ao vivo</span></h1>
                <p class="page-sub">Tudo o que você muda aqui aparece no site na hora.</p>

                <button class="post-cta" data-post>
                    <span class="post-cam">${ICON.camera}</span>
                    <span><b>Postar foto no site</b><small>Tire uma foto do treino ou escolha da galeria</small></span>
                </button>

                <div class="section-label">Postagens</div>
                ${posts.length ? `<div class="post-grid">${posts.map((p) => `
                    <figure class="post ${p.active ? '' : 'off'}">
                        <img src="${esc(p.url)}" alt="" loading="lazy">
                        <figcaption>
                            <span>${esc(p.description || p.title)}</span>
                            <small>${p.author ? esc(p.author) + ' · ' : ''}${ago(p.created_at)}${p.active ? '' : ' · oculta'}</small>
                        </figcaption>
                        ${p.type === 'image' && (p.posted_by === session.user.id || session.user.role === 'admin') ? `
                        <div class="post-actions">
                            <button class="icon-btn" data-toggle="${p.id}" aria-label="${p.active ? 'Ocultar do site' : 'Mostrar no site'}">${p.active ? ICON.eye : ICON.eyeOff}</button>
                            <button class="icon-btn danger" data-del="${p.id}" aria-label="Apagar">${ICON.trash}</button>
                        </div>` : ''}
                    </figure>`).join('')}</div>`
                    : '<div class="empty"><b>Nenhuma foto ainda</b>Poste a primeira foto do treino de hoje.</div>'}

                <div class="section-label">Fotos do site</div>
                <div class="slot-grid">${SLOTS.map((sl) => `
                    <div class="slot">
                        <div class="slot-img"><img src="${esc(images[sl.id] || sl.def)}" alt="" loading="lazy">${images[sl.id] ? '<span class="badge ok">Sua foto</span>' : '<span class="badge">Padrão</span>'}</div>
                        <b>${sl.label}</b>
                        <div class="slot-actions">
                            <button class="btn btn-ghost btn-sm" data-slot="${sl.id}">Trocar</button>
                            ${images[sl.id] ? `<button class="btn btn-ghost btn-sm" data-reset="${sl.id}" aria-label="Voltar para a foto padrão">↺</button>` : ''}
                        </div>
                    </div>`).join('')}</div>

                <div class="section-label">Grade de treinos</div>
                ${[1, 2, 3, 4, 5, 6, 0].filter((d) => byDay[d]).map((d) => `
                    <div class="grade-day"><span>${WEEK_FULL[d]}</span>
                        ${byDay[d].sort((a, b) => a.start_time.localeCompare(b.start_time)).map((c) => `
                        <button class="grade-row mod-${c.modality} ${c.active ? '' : 'off'}" data-class="${c.id}">
                            <time>${esc(c.start_time)}<small>${esc(c.end_time)}</small></time>
                            <span><b>${esc(MOD[c.modality] || c.modality)}</b><small>${c.professor_name ? esc(c.professor_name) : 'Sem professor'}${c.capacity ? ` · ${c.capacity} vagas` : ''}${c.active ? '' : ' · pausada'}</small></span>
                            ${ICON.edit}
                        </button>`).join('')}
                    </div>`).join('') || '<div class="empty"><b>Grade vazia</b>Cadastre a primeira aula.</div>'}
                <button class="btn btn-primary btn-block" data-new-class style="margin-top:0.8rem">+ Nova aula</button>
                <div class="links" style="margin-top:1.4rem"><a href="../" target="_blank" rel="noopener">Ver o site <span>↗</span></a></div>`;

            $('[data-post]', view).addEventListener('click', newPost);
            $('[data-toggle]', view).forEach((b) => b.addEventListener('click', () => withBtn(b, async () => {
                const p = posts.find((x) => x.id === Number(b.dataset.toggle));
                const r = await api(`/api/posts/${p.id}`, { method: 'PUT', body: { active: p.active ? 0 : 1 } });
                p.active = r.active;
                toast(p.active ? 'Foto de volta no site' : 'Foto escondida do site');
                draw();
            })));
            $('[data-del]', view).forEach((b) => b.addEventListener('click', () => {
                if (!confirm('Apagar essa foto do site?')) return;
                withBtn(b, async () => {
                    await api(`/api/posts/${b.dataset.del}`, { method: 'DELETE' });
                    posts = posts.filter((x) => x.id !== Number(b.dataset.del));
                    toast('Foto apagada');
                    draw();
                });
            }));
            $('[data-slot]', view).forEach((b) => b.addEventListener('click', async () => {
                const file = await pickPhoto();
                if (!file) return;
                withBtn(b, async () => {
                    b.textContent = 'Enviando...';
                    const form = new FormData();
                    form.append('image', await shrinkPhoto(file, 2000));
                    images = await api(`/api/site/images/${b.dataset.slot}`, { method: 'POST', form });
                    toast('Foto do site trocada ✓');
                    draw();
                });
            }));
            $('[data-reset]', view).forEach((b) => b.addEventListener('click', () => {
                if (!confirm('Voltar para a foto padrão?')) return;
                withBtn(b, async () => {
                    images = await api(`/api/site/images/${b.dataset.reset}`, { method: 'DELETE' });
                    draw();
                });
            }));
            $('[data-class]', view).forEach((b) => b.addEventListener('click', () => editClass(classes.find((c) => c.id === Number(b.dataset.class)))));
            $('[data-new-class]', view).addEventListener('click', () => editClass(null));
        };

        async function newPost() {
            const file = await pickPhoto();
            if (!file) return;
            const photo = await shrinkPhoto(file);
            const preview = URL.createObjectURL(photo);
            openSheet(`<h3>Nova postagem</h3>
                <img class="post-preview" src="${preview}" alt="">
                <div class="field"><label for="cap">Legenda</label>
                    <textarea class="input" id="cap" maxlength="300" placeholder="Ex: Sparring de sexta! Bora que sábado tem mais 🔥"></textarea></div>
                <button class="btn btn-primary btn-block" id="pub">Publicar no site</button>`, (sheet) => {
                $('#cap', sheet).focus();
                $('#pub', sheet).addEventListener('click', (e) => withBtn(e.currentTarget, async () => {
                    e.currentTarget.textContent = 'Publicando...';
                    const form = new FormData();
                    form.append('image', photo);
                    form.append('caption', $('#cap', sheet).value);
                    const item = await api('/api/posts', { method: 'POST', form });
                    posts.unshift({ ...item, author: session.user.name, created_at: item.created_at });
                    URL.revokeObjectURL(preview);
                    closeSheet();
                    confetti($('[data-post]', view) || document.body);
                    toast('Publicado! Já está no site 🔥');
                    draw();
                }));
            });
        }

        function editClass(c) {
            const isNew = !c;
            c = c || { modality: 'muay', weekday: 1, start_time: '19:00', end_time: '20:30', professor_id: session.user.role === 'professor' ? session.user.id : null, capacity: null, active: 1 };
            openSheet(`<h3>${isNew ? 'Nova aula' : 'Editar aula'}</h3>
                <form id="classForm">
                    <div class="field"><span class="label">Turma</span>
                        <div class="chips" id="cMod">${Object.entries(MOD).map(([k, v]) => `<button type="button" class="chip ${c.modality === k ? 'on' : ''}" data-v="${k}"><span class="dot" style="background:var(--c-${k})"></span>${v}</button>`).join('')}</div></div>
                    <div class="field"><span class="label">Dia</span>
                        <div class="chips" id="cDay">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="chip ${c.weekday === d ? 'on' : ''}" data-v="${d}">${WEEK[d]}</button>`).join('')}</div></div>
                    <div class="row2">
                        <div class="field"><label for="cs">Início</label><input class="input" id="cs" type="time" value="${esc(c.start_time)}" required></div>
                        <div class="field"><label for="ce">Fim</label><input class="input" id="ce" type="time" value="${esc(c.end_time)}" required></div>
                    </div>
                    <div class="field"><label for="cp">Professor</label>
                        <select class="input" id="cp"><option value="">Sem professor</option>${profs.map((p) => `<option value="${p.id}" ${p.id === c.professor_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
                    <div class="row2">
                        <div class="field"><label for="cv">Vagas</label><input class="input" id="cv" type="number" min="1" placeholder="Sem limite" value="${c.capacity || ''}"></div>
                        <div class="field"><span class="label">Situação</span><label class="check" style="margin-top:0.7rem"><input type="checkbox" id="ca" ${c.active ? 'checked' : ''}> Aula ativa</label></div>
                    </div>
                    <button class="btn btn-primary btn-block" type="submit">${isNew ? 'Criar aula' : 'Salvar'}</button>
                    ${isNew ? '' : '<button class="btn btn-danger btn-block" type="button" id="cDel" style="margin-top:0.5rem">Apagar aula</button>'}
                </form>`, (sheet) => {
                const single = (id) => $(`#${id} .chip`, sheet).forEach((b) => b.addEventListener('click', () => {
                    $(`#${id} .chip`, sheet).forEach((x) => x.classList.toggle('on', x === b));
                }));
                single('cMod');
                single('cDay');
                $('#classForm', sheet).addEventListener('submit', (e) => {
                    e.preventDefault();
                    withBtn(e.target.querySelector('[type=submit]'), async () => {
                        const body = {
                            modality: $('#cMod .chip.on', sheet).dataset.v,
                            weekday: Number($('#cDay .chip.on', sheet).dataset.v),
                            start_time: $('#cs', sheet).value, end_time: $('#ce', sheet).value,
                            professor_id: $('#cp', sheet).value || null, capacity: $('#cv', sheet).value || null,
                            active: $('#ca', sheet).checked ? 1 : 0,
                        };
                        const saved = await api(isNew ? '/api/admin/classes' : `/api/admin/classes/${c.id}`, { method: isNew ? 'POST' : 'PUT', body });
                        classes = isNew ? [...classes, saved] : classes.map((x) => (x.id === saved.id ? saved : x));
                        closeSheet();
                        toast(isNew ? 'Aula criada. Já está na agenda do site ✓' : 'Aula atualizada ✓');
                        draw();
                    });
                });
                $('#cDel', sheet)?.addEventListener('click', (e) => {
                    if (!confirm('Apagar essa aula? As presenças dela também somem.')) return;
                    withBtn(e.currentTarget, async () => {
                        await api(`/api/admin/classes/${c.id}`, { method: 'DELETE' });
                        classes = classes.filter((x) => x.id !== c.id);
                        closeSheet();
                        toast('Aula apagada');
                        draw();
                    });
                });
            });
        }

        draw();
    }

    // =========================================================
    // Perfil (todos)
    // =========================================================
    function viewPerfil(view) {
        const u = session.user;
        const staff = isStaff();
        const myMods = String(u.modalities || '').split(',').filter(Boolean);

        view.innerHTML = `
            <div class="profile-head">
                <div class="avatar big">${u.photo_url ? `<img src="${esc(u.photo_url)}" alt="">` : esc(initials(u.name))}</div>
                <div><h2>${esc(u.name || u.username)}</h2><p>${u.phone ? fmtPhone(u.phone) : esc(u.username)}${u.belt ? ` · ${esc(u.belt)}` : ''}</p></div>
            </div>
            <div data-install-slot>${installCard()}</div>

            <form class="panel" id="profileForm">
                <h3>Meus dados</h3>
                <div class="field"><label for="pn">Nome</label><input class="input" id="pn" value="${esc(u.name || '')}" required></div>
                ${u.role !== 'admin' ? `<div class="field"><label for="pp">Celular</label><input class="input" id="pp" type="tel" inputmode="numeric" value="${esc(fmtPhone(u.phone))}"></div>` : ''}
                <div class="field"><label for="pe">E-mail</label><input class="input" id="pe" type="email" value="${esc(u.email || '')}"></div>
                <div class="field"><span class="label">${staff ? 'Modalidades que ensino' : 'O que eu treino'}</span>
                    <div class="chips" id="pmods">${Object.entries(MOD).map(([k, v]) => `<button type="button" class="chip ${myMods.includes(k) ? 'on' : ''}" data-mod="${k}"><span class="dot" style="background:var(--c-${k})"></span>${v}</button>`).join('')}</div></div>
                ${staff ? `
                <div class="field"><label for="pb">Graduação</label><input class="input" id="pb" value="${esc(u.belt || '')}" placeholder="Ex: Kruang preto, Kru"></div>
                <div class="field"><label for="pbio">Sobre você (aparece no site)</label><textarea class="input" id="pbio" maxlength="400">${esc(u.bio || '')}</textarea></div>
                <div class="field"><label for="pf">Foto (aparece no site)</label><input class="input" id="pf" type="file" accept="image/jpeg,image/png,image/webp"></div>` : ''}
                <button class="btn btn-primary btn-block" type="submit">Salvar</button>
            </form>

            <form class="panel" id="pwForm">
                <h3>Trocar senha</h3>
                <input type="text" autocomplete="username" value="${esc(u.username)}" hidden>
                <div class="field"><label for="cp">Senha atual</label><input class="input" id="cp" type="password" autocomplete="current-password" required></div>
                <div class="field"><label for="np">Nova senha</label><input class="input" id="np" type="password" autocomplete="new-password" required></div>
                <button class="btn btn-ghost btn-block" type="submit">Trocar senha</button>
            </form>

            <div class="links">
                <a href="../">Ir para o site <span>↗</span></a>
                ${u.role === 'admin' ? '<a href="../admin.html">Painel administrativo <span>↗</span></a>' : ''}
                <button id="logout" style="color:var(--bad)">Sair da conta <span>→</span></button>
            </div>`;

        const pp = $('#pp', view);
        if (pp) pp.addEventListener('input', () => { pp.value = maskPhone(pp.value); });
        $$('#pmods .chip', view).forEach((c) => c.addEventListener('click', () => c.classList.toggle('on')));

        $('#profileForm', view).addEventListener('submit', (e) => {
            e.preventDefault();
            withBtn(e.target.querySelector('[type=submit]'), async () => {
                const body = { name: $('#pn', view).value, email: $('#pe', view).value, modalities: $$('#pmods .chip.on', view).map((c) => c.dataset.mod) };
                if (pp) body.phone = pp.value;
                if (staff) { body.belt = $('#pb', view).value; body.bio = $('#pbio', view).value; }
                let r = await api('/api/me', { method: 'PUT', body });
                const file = staff && $('#pf', view).files[0];
                if (file) {
                    const form = new FormData();
                    form.append('photo', file);
                    r = await api('/api/me/photo', { method: 'POST', form });
                }
                saveSession({ ...session, user: r.user });
                toast('Perfil salvo ✓');
                viewPerfil(view);
            });
        });

        $('#pwForm', view).addEventListener('submit', (e) => {
            e.preventDefault();
            withBtn(e.target.querySelector('[type=submit]'), async () => {
                await api('/api/auth/password', { method: 'PUT', body: { currentPassword: $('#cp', view).value, newPassword: $('#np', view).value } });
                e.target.reset();
                toast('Senha alterada ✓');
            });
        });

        $('#logout', view).addEventListener('click', () => {
            if (!confirm('Sair da conta?')) return;
            saveSession(null);
            go('');
        });
    }

    // =========================================================
    // QR code de presença
    // =========================================================
    const loaded = {};
    function loadScript(src) {
        loaded[src] ||= new Promise((resolve, reject) => {
            const el = document.createElement('script');
            el.src = src;
            el.onload = resolve;
            el.onerror = () => { delete loaded[src]; reject(new Error('Não foi possível carregar o leitor. Verifique a internet.')); };
            document.head.appendChild(el);
        });
        return loaded[src];
    }

    function pendingQr() { try { return sessionStorage.getItem(PENDING_QR); } catch { return null; } }
    function setPendingQr(v) { try { v ? sessionStorage.setItem(PENDING_QR, v) : sessionStorage.removeItem(PENDING_QR); } catch { /* ignore */ } }

    // QR aberto pela câmera do celular: /app/?qr=CODIGO -> guarda e limpa a URL
    {
        const params = new URLSearchParams(location.search);
        if (params.get('qr')) {
            setPendingQr(params.get('qr'));
            params.delete('qr');
            const qs = params.toString();
            history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
        }
    }

    /** Endereço que vai dentro do QR: abre o app já registrando a presença. */
    const qrUrl = (code) => new URL(`./?qr=${encodeURIComponent(code)}`, document.baseURI.split(/[?#]/)[0]).href;

    function qrSvg(text) {
        const qr = window.qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    }

    function overlay(html, cls = '') {
        const el = document.createElement('div');
        el.className = `overlay ${cls}`;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.innerHTML = html;
        document.body.appendChild(el);
        document.body.classList.add('no-scroll');
        const close = () => { el.remove(); if (!$('.overlay')) document.body.classList.remove('no-scroll'); };
        return { el, close };
    }

    // ----- aluno: leitor -----
    async function openScanner() {
        if (!navigator.mediaDevices?.getUserMedia) {
            toast('Seu navegador não abre a câmera aqui. Use a câmera do celular apontando para o QR.', 'err');
            return;
        }
        const { el, close } = overlay(`
            <div class="scanner">
                <video playsinline muted></video>
                <div class="scan-frame"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div>
                <div class="scan-top"><b>Escanear QR da aula</b><button class="icon-btn" data-close aria-label="Fechar">✕</button></div>
                <p class="scan-hint">Aponte para o QR na tela do professor ou na recepção</p>
            </div>`, 'dark');
        const video = $('video', el);
        let stream = null;
        let stopped = false;
        const stop = () => {
            stopped = true;
            stream?.getTracks().forEach((t) => t.stop());
            close();
        };
        $('[data-close]', el).addEventListener('click', stop);

        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        } catch (e) {
            stop();
            toast(e.name === 'NotAllowedError'
                ? 'Sem permissão para a câmera. Libere nas configurações ou use a câmera do celular.'
                : 'Não deu para abrir a câmera. Use a câmera do celular apontando para o QR.', 'err');
            return;
        }
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream;
        await video.play().catch(() => {});

        // BarcodeDetector (Android/Chrome) é nativo e rápido; senão usa o jsQR
        let detect;
        if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats?.().catch(() => []))?.includes('qr_code')) {
            const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
            detect = async () => (await detector.detect(video))[0]?.rawValue || null;
        } else {
            try { await loadScript('../vendor/jsQR.js'); } catch (e) { stop(); toast(e.message, 'err'); return; }
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            detect = async () => {
                const w = video.videoWidth;
                const h = video.videoHeight;
                if (!w) return null;
                const scale = Math.min(1, 720 / Math.max(w, h));
                canvas.width = Math.round(w * scale);
                canvas.height = Math.round(h * scale);
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                return window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
            };
        }

        const tick = async () => {
            if (stopped) return;
            let text = null;
            try { text = await detect(); } catch { /* frame ruim, tenta o próximo */ }
            if (stopped) return;
            if (text) {
                navigator.vibrate?.(40);
                stop();
                qrCheckin(text);
                return;
            }
            setTimeout(tick, 180);
        };
        tick();
    }

    async function qrCheckin(code, classId) {
        setPendingQr(null);
        if (!session) { setPendingQr(code); return render(); }
        if (isStaff()) return toast('Esse QR é para os alunos. Você faz a chamada pela aba Chamada.', 'err');
        let r;
        try {
            r = await api('/api/app/qr-checkin', { method: 'POST', body: { code, class_id: classId } });
        } catch (e) {
            const { el, close } = overlay(`<div class="qr-result bad"><div class="qr-icon">!</div><h2>Não deu certo</h2><p>${esc(e.message)}</p>
                <button class="btn btn-primary btn-block" data-again>Escanear de novo</button><button class="btn btn-ghost btn-block" data-close>Fechar</button></div>`);
            $('[data-close]', el).addEventListener('click', close);
            $('[data-again]', el).addEventListener('click', () => { close(); openScanner(); });
            return;
        }
        if (r.choose) {
            openSheet(`<h3>Qual aula você vai fazer?</h3><p class="hint">Tem mais de uma turma agora.</p>
                ${r.choose.map((c) => `<button class="pick-class mod-${c.modality}" data-cls="${c.class_id}"><b>${c.start_time}</b>
                    <span>${MOD_EMOJI[c.modality] || ''} ${esc(c.modality_name)}<small>${c.professor_name ? `Prof. ${esc(c.professor_name)}` : ''}</small></span></button>`).join('')}`,
            (sheet) => $('[data-cls]', sheet).forEach((b) => b.addEventListener('click', () => { closeSheet(); qrCheckin(code, Number(b.dataset.cls)); })));
            return;
        }
        const ses = r.session;
        const { el, close } = overlay(`<div class="qr-result ok"><div class="qr-icon">✓</div>
            <h2>${r.already ? 'Presença já registrada' : 'Presença confirmada!'}</h2>
            <p><b>${MOD_EMOJI[ses.modality] || ''} ${esc(ses.modality_name)}</b> · ${ses.start_time} – ${ses.end_time}${ses.professor_name ? `<br>Prof. ${esc(ses.professor_name)}` : ''}</p>
            <p class="hint">${r.already ? 'Você já estava na lista dessa aula. Bom treino!' : 'Bom treino, ' + esc(firstName(session.user.name)) + '! 🔥'}</p>
            <button class="btn btn-primary btn-block" data-close>Bora!</button></div>`);
        if (!r.already) confetti($('.qr-icon', el));
        $('[data-close]', el).addEventListener('click', () => { close(); if (!location.hash || location.hash === '#aulas') render(); });
    }

    // ----- professor: QR da aula em tela cheia -----
    async function openQrScreen(s, onClose) {
        try { await loadScript('../vendor/qrcode.js'); } catch (e) { toast(e.message, 'err'); return; }
        const { el, close } = overlay(`
            <div class="qr-screen mod-${s.modality}">
                <div class="qr-top">
                    <div><span class="kicker">QR de presença</span><h2>${esc(s.modality_name)}</h2>
                        <p>${s.start_time} – ${s.end_time}${s.professor_name ? ` · ${esc(s.professor_name)}` : ''}</p></div>
                    <button class="icon-btn" data-close aria-label="Fechar">✕</button>
                </div>
                <div class="qr-box"><div class="qr-code" id="qrCode"><div class="skeleton" style="height:100%;margin:0"></div></div>
                    <div class="qr-timer"><span id="qrBar"></span></div></div>
                <p class="qr-help">Alunos: abram o app <b>${BRAND}</b> e toquem em <b>Escanear QR</b> (ou usem a câmera do celular).</p>
                <div class="qr-live"><b id="qrCount">0</b> presente(s)<div id="qrNames"></div></div>
                <button class="btn btn-ghost btn-sm" data-full>⛶ Tela cheia</button>
            </div>`, 'dark');

        let timer = null;
        let alive = true;
        let wake = null;
        let lastCount = -1;
        const requestWake = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } };
        const onVisible = () => { if (document.visibilityState === 'visible' && alive) requestWake(); };
        document.addEventListener('visibilitychange', onVisible);
        requestWake();

        const finish = () => {
            alive = false;
            clearTimeout(timer);
            wake?.release().catch(() => {});
            document.removeEventListener('visibilitychange', onVisible);
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            close();
            onClose?.();
        };
        $('[data-close]', el).addEventListener('click', finish);
        $('[data-full]', el).addEventListener('click', () => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            else el.requestFullscreen?.().catch(() => toast('Tela cheia indisponível neste aparelho', 'err'));
        });

        const refresh = async () => {
            if (!alive) return;
            let r;
            try {
                r = await api(`/api/prof/qr?class_id=${s.class_id}&date=${s.date}`);
            } catch (e) {
                if (!alive) return;
                $('#qrCode', el).innerHTML = `<div class="qr-off"><b>QR indisponível</b>${esc(e.message)}</div>`;
                $('#qrBar', el).style.animation = 'none';
                timer = setTimeout(refresh, 30000);
                return;
            }
            if (!alive) return;
            $('#qrCode', el).innerHTML = qrSvg(qrUrl(r.code));
            const bar = $('#qrBar', el);
            bar.style.animation = 'none';
            void bar.offsetWidth;
            bar.style.animation = `qr-drain ${r.refresh_ms}ms linear forwards`;
            $('#qrCount', el).textContent = r.present.length;
            $('#qrNames', el).innerHTML = r.present.slice(0, 12).map((p, i) =>
                `<span class="${i < r.present.length - Math.max(lastCount, 0) && lastCount >= 0 ? 'new' : ''}">${p.via === 'qr' ? '📷 ' : ''}${esc(firstName(p.name))}</span>`).join('')
                + (r.present.length > 12 ? `<span>+${r.present.length - 12}</span>` : '');
            if (lastCount >= 0 && r.present.length > lastCount) navigator.vibrate?.(20);
            lastCount = r.present.length;
            timer = setTimeout(refresh, r.refresh_ms + 150);
        };
        refresh();
    }

    // =========================================================
    // Início
    // =========================================================
    const updateOnline = () => { $('#offlineBar').hidden = navigator.onLine; };
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    updateOnline();

    if ('serviceWorker' in navigator && !EMBED) {
        window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {}));
    }

    // Atualiza os dados do usuário em segundo plano (perfil pode ter mudado pelo admin)
    if (session && !DEMO) api('/api/auth/me').then((r) => saveSession({ ...session, user: r.user })).catch(() => {});

    render();
    setTimeout(() => $('#splash').classList.add('out'), EMBED ? 0 : 350);
    if (session && pendingQr() && !EMBED) qrCheckin(pendingQr());
    // vitrine do site: ?qrok mostra a tela de presença confirmada pelo QR
    if (EMBED && PARAMS.has('qrok')) setTimeout(() => qrCheckin('DEMO'), 250);
})();
