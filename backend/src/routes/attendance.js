'use strict';
// Check-in do aluno ("vou na aula"), chamada do professor (presente/faltou) e presença por QR code.

const crypto = require('crypto');
const {
    db, HttpError, MODALITIES, QR_KEY, toInt, clean, toMinutes, now, isISODate, addDays, weekdayOf,
    protect, staffOnly, adminOnly, rateLimiter,
} = require('../core');

const BOOK_AHEAD_DAYS = 7;   // aluno vê e confirma até 7 dias à frente
const MARK_BACK_DAYS = 60;   // professor ajusta chamadas de até 60 dias atrás

// ----- QR code de presença -----
// Dois tipos de código, ambos assinados (HMAC) para ninguém conseguir inventar um:
//   R<aula>.<yyyymmdd>.<passo>.<assinatura>  QR da aula, na tela do professor; troca a cada QR_STEP segundos
//   F<versão>.<assinatura>                    QR fixo da recepção (impresso); vale para a aula que estiver rolando
const QR_STEP = 15;          // segundos entre um QR e outro na tela
const QR_VALID_STEPS = 8;    // o QR da tela vale ~2 min (dá tempo de entrar na conta antes)
const QR_OPEN_BEFORE = 30;   // minutos antes do início em que o QR já marca presença

const qrSign = (payload) => crypto.createHmac('sha256', QR_KEY).update(payload).digest('base64url').slice(0, 12);
const qrStep = () => Math.floor(Date.now() / 1000 / QR_STEP);
const fixedVersion = () => db.prepare(`SELECT value FROM settings WHERE key = 'qr_fixed_version'`).get()?.value || '1';
const qrOpen = (cls, t) => toMinutes(cls.start_time) - QR_OPEN_BEFORE <= t.minutes && t.minutes < toMinutes(cls.end_time);
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

function classCode(classId, date, step) {
    const payload = `R${classId}.${date.replace(/-/g, '')}.${step}`;
    return `${payload}.${qrSign(payload)}`;
}
function fixedCode() {
    const payload = `F${fixedVersion()}`;
    return `${payload}.${qrSign(payload)}`;
}

/** Aceita o código puro ou a URL inteira lida pela câmera. Devolve null se a assinatura não bater. */
function parseCode(raw) {
    let code = String(raw || '').trim();
    const inUrl = code.match(/[?&]qr=([^&#\s]+)/);
    if (inUrl) { try { code = decodeURIComponent(inUrl[1]); } catch { return null; } }
    const dot = code.lastIndexOf('.');
    if (dot < 1 || code.length > 80) return null;
    const payload = code.slice(0, dot);
    const sig = Buffer.from(code.slice(dot + 1));
    const expected = Buffer.from(qrSign(payload));
    if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) return null;
    let m = payload.match(/^R(\d+)\.(\d{4})(\d{2})(\d{2})\.(\d+)$/);
    if (m) return { kind: 'class', classId: Number(m[1]), date: `${m[2]}-${m[3]}-${m[4]}`, step: Number(m[5]) };
    m = payload.match(/^F(\w+)$/);
    if (m) return { kind: 'fixed', version: m[1] };
    return null;
}

const qrLimiter = rateLimiter(40, 15 * 60 * 1000);

const classById = (id) => db.prepare(`
    SELECT c.*, u.name AS professor_name FROM classes c LEFT JOIN users u ON u.id = c.professor_id
    WHERE c.id = ?`).get(toInt(id, -1));

const countGoing = (classId, date) => db.prepare(
    `SELECT COUNT(*) AS n FROM checkins WHERE class_id = ? AND date = ? AND status IN ('going', 'present')`,
).get(classId, date).n;

/** Valida que a aula acontece nessa data. */
function sessionOf(classId, date) {
    if (!isISODate(date)) throw new HttpError(400, 'Data inválida');
    const cls = classById(classId);
    if (!cls || !cls.active) throw new HttpError(404, 'Aula não encontrada');
    if (weekdayOf(date) !== cls.weekday) throw new HttpError(400, 'Essa aula não acontece nesse dia');
    return cls;
}

const classView = (c) => ({
    class_id: c.id,
    modality: c.modality,
    modality_name: MODALITIES[c.modality] || c.modality,
    start_time: c.start_time,
    end_time: c.end_time,
    professor_name: c.professor_name || null,
    capacity: c.capacity || null,
});

/** Semana ISO (ano-semana) para calcular sequência de semanas treinando. */
function isoWeek(iso) {
    const d = new Date(`${iso}T12:00:00Z`);
    const day = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - day + 3);
    const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
    const week = 1 + Math.round(((d - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
    return `${d.getUTCFullYear()}-${String(week).padStart(2, '0')}`;
}

module.exports = (app) => {
    // ==================== ALUNO ====================

    // Próximas aulas com contagem de confirmados e o meu status
    app.get('/api/app/sessions', protect, (req, res) => {
        const t = now();
        const classes = db.prepare(`SELECT c.*, u.name AS professor_name FROM classes c
                                    LEFT JOIN users u ON u.id = c.professor_id
                                    WHERE c.active = 1 ORDER BY c.start_time`).all();
        const mine = db.prepare('SELECT status FROM checkins WHERE class_id = ? AND date = ? AND user_id = ?');

        const out = [];
        for (let i = 0; i < BOOK_AHEAD_DAYS; i++) {
            const date = addDays(t.date, i);
            const wd = weekdayOf(date);
            for (const c of classes) {
                if (c.weekday !== wd) continue;
                if (i === 0 && toMinutes(c.end_time) <= t.minutes) continue; // já terminou
                const started = i === 0 && toMinutes(c.start_time) <= t.minutes;
                out.push({
                    ...classView(c),
                    date,
                    started,
                    going_count: countGoing(c.id, date),
                    my_status: mine.get(c.id, date, req.user.id)?.status || null,
                });
            }
        }
        res.json({ today: t.date, sessions: out });
    });

    // "Vou nessa aula"
    app.post('/api/app/checkins', protect, (req, res) => {
        const { class_id: classId, date } = req.body || {};
        const cls = sessionOf(classId, date);
        const t = now();
        if (date < t.date || date > addDays(t.date, BOOK_AHEAD_DAYS)) throw new HttpError(400, 'Só dá para confirmar aulas dos próximos 7 dias');
        if (date === t.date && toMinutes(cls.end_time) <= t.minutes) throw new HttpError(400, 'Essa aula já terminou');

        const existing = db.prepare('SELECT * FROM checkins WHERE class_id = ? AND date = ? AND user_id = ?').get(cls.id, date, req.user.id);
        if (existing && existing.status !== 'absent') return res.json({ status: existing.status, going_count: countGoing(cls.id, date) });

        if (cls.capacity && countGoing(cls.id, date) >= cls.capacity) throw new HttpError(409, 'Turma lotada para esse dia');

        db.prepare(`INSERT INTO checkins (class_id, date, user_id, status) VALUES (?, ?, ?, 'going')
                    ON CONFLICT (class_id, date, user_id) DO UPDATE SET status = 'going', updated_at = CURRENT_TIMESTAMP`)
            .run(cls.id, date, req.user.id);
        res.status(201).json({ status: 'going', going_count: countGoing(cls.id, date) });
    });

    // Desistir (só antes da aula começar e se o professor ainda não marcou presença)
    app.delete('/api/app/checkins', protect, (req, res) => {
        const { class_id: classId, date } = req.body || {};
        const cls = sessionOf(classId, date);
        const existing = db.prepare('SELECT * FROM checkins WHERE class_id = ? AND date = ? AND user_id = ?').get(cls.id, date, req.user.id);
        if (!existing) return res.json({ status: null, going_count: countGoing(cls.id, date) });
        if (existing.status !== 'going') throw new HttpError(400, 'O professor já fez a chamada dessa aula');
        const t = now();
        if (date < t.date || (date === t.date && toMinutes(cls.start_time) <= t.minutes)) {
            throw new HttpError(400, 'A aula já começou');
        }
        db.prepare('DELETE FROM checkins WHERE id = ?').run(existing.id);
        res.json({ status: null, going_count: countGoing(cls.id, date) });
    });

    // Histórico e estatísticas do aluno
    app.get('/api/app/history', protect, (req, res) => {
        const t = now();
        const rows = db.prepare(`
            SELECT k.date, k.status, c.modality, c.start_time, c.end_time
            FROM checkins k JOIN classes c ON c.id = k.class_id
            WHERE k.user_id = ? ORDER BY k.date DESC, c.start_time DESC LIMIT 200`).all(req.user.id);

        const present = rows.filter((r) => r.status === 'present');
        const month = t.date.slice(0, 7);
        const byModality = {};
        for (const r of present) byModality[r.modality] = (byModality[r.modality] || 0) + 1;

        // semanas seguidas com pelo menos uma presença (a semana atual não quebra a sequência)
        const weeks = new Set(present.map((r) => isoWeek(r.date)));
        let streak = 0;
        let cursor = t.date;
        if (!weeks.has(isoWeek(cursor))) cursor = addDays(cursor, -7);
        while (weeks.has(isoWeek(cursor))) { streak++; cursor = addDays(cursor, -7); }

        res.json({
            stats: {
                total: present.length,
                month: present.filter((r) => r.date.startsWith(month)).length,
                streak_weeks: streak,
                absences: rows.filter((r) => r.status === 'absent').length,
                by_modality: byModality,
            },
            items: rows.map((r) => ({ ...r, modality_name: MODALITIES[r.modality] || r.modality })),
        });
    });

    // ==================== PROFESSOR ====================

    // Aulas do dia com a lista de quem vai / veio
    app.get('/api/prof/sessions', staffOnly, (req, res) => {
        const t = now();
        const date = isISODate(req.query.date) ? req.query.date : t.date;
        const wd = weekdayOf(date);
        const classes = db.prepare(`SELECT c.*, u.name AS professor_name FROM classes c
                                    LEFT JOIN users u ON u.id = c.professor_id
                                    WHERE c.active = 1 AND c.weekday = ? ORDER BY c.start_time`).all(wd);
        const people = db.prepare(`
            SELECT k.user_id, k.status, k.via, u.name, u.phone
            FROM checkins k JOIN users u ON u.id = k.user_id
            WHERE k.class_id = ? AND k.date = ? ORDER BY u.name COLLATE NOCASE`);

        res.json({
            date,
            today: t.date,
            sessions: classes.map((c) => {
                const list = people.all(c.id, date);
                return {
                    ...classView(c),
                    date,
                    mine: c.professor_id === req.user.id,
                    attendees: list,
                    counts: {
                        going: list.filter((p) => p.status === 'going').length,
                        present: list.filter((p) => p.status === 'present').length,
                        absent: list.filter((p) => p.status === 'absent').length,
                    },
                };
            }),
        });
    });

    // Marca presença/falta, adiciona aluno avulso ou remove da lista
    app.put('/api/prof/attendance', staffOnly, (req, res) => {
        const { class_id: classId, date, user_id: userId } = req.body || {};
        const status = req.body?.status ?? null;
        const cls = sessionOf(classId, date);
        const t = now();

        if (date < addDays(t.date, -MARK_BACK_DAYS)) throw new HttpError(400, 'Chamada muito antiga para alterar');
        if (status !== null && !['going', 'present', 'absent'].includes(status)) throw new HttpError(400, 'Status inválido');
        if ((status === 'present' || status === 'absent') && date > t.date) throw new HttpError(400, 'Só dá para marcar presença no dia da aula ou depois');

        const student = db.prepare(`SELECT id FROM users WHERE id = ? AND active = 1`).get(toInt(userId, -1));
        if (!student) throw new HttpError(404, 'Aluno não encontrado');

        if (status === null) {
            db.prepare('DELETE FROM checkins WHERE class_id = ? AND date = ? AND user_id = ?').run(cls.id, date, student.id);
        } else {
            db.prepare(`INSERT INTO checkins (class_id, date, user_id, status, marked_by) VALUES (?, ?, ?, ?, ?)
                        ON CONFLICT (class_id, date, user_id)
                        DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by, via = NULL, updated_at = CURRENT_TIMESTAMP`)
                .run(cls.id, date, student.id, status, req.user.id);
        }
        res.json({ ok: true, status });
    });

    // Lista de alunos com frequência (busca por nome/telefone)
    app.get('/api/prof/students', staffOnly, (req, res) => {
        const t = now();
        const since = addDays(t.date, -30);
        const q = clean(req.query.q);
        const like = q ? `%${q.replace(/[%_]/g, '')}%` : '%';
        const digits = q ? q.replace(/\D/g, '') : '';
        const rows = db.prepare(`
            SELECT u.id, u.name, u.phone, u.modalities, u.active, u.created_at,
                   (SELECT COUNT(*) FROM checkins k WHERE k.user_id = u.id AND k.status = 'present' AND k.date >= ?) AS present_30,
                   (SELECT COUNT(*) FROM checkins k WHERE k.user_id = u.id AND k.status = 'present') AS present_total,
                   (SELECT MAX(date) FROM checkins k WHERE k.user_id = u.id AND k.status = 'present') AS last_present
            FROM users u
            WHERE u.role = 'aluno' AND u.active = 1 AND (u.name LIKE ? ${digits ? 'OR u.phone LIKE ?' : ''})
            ORDER BY u.name COLLATE NOCASE LIMIT 300`).all(since, like, ...(digits ? [`%${digits}%`] : []));
        res.json(rows);
    });

    // ==================== QR CODE ====================

    // QR da aula para a tela do professor (o app pede um novo a cada QR_STEP segundos)
    app.get('/api/prof/qr', staffOnly, (req, res) => {
        const t = now();
        const date = isISODate(req.query.date) ? req.query.date : t.date;
        const cls = sessionOf(req.query.class_id, date);
        if (date !== t.date) throw new HttpError(400, 'O QR só funciona no dia da aula');
        if (!qrOpen(cls, t)) {
            throw new HttpError(400, `O QR dessa aula funciona das ${hhmm(Math.max(0, toMinutes(cls.start_time) - QR_OPEN_BEFORE))} às ${cls.end_time}`);
        }
        const step = qrStep();
        const present = db.prepare(`
            SELECT k.user_id, k.via, u.name FROM checkins k JOIN users u ON u.id = k.user_id
            WHERE k.class_id = ? AND k.date = ? AND k.status = 'present' ORDER BY k.updated_at DESC, k.id DESC`).all(cls.id, date);
        res.json({
            code: classCode(cls.id, date, step),
            refresh_ms: Math.max(1000, (step + 1) * QR_STEP * 1000 - Date.now()),
            session: { ...classView(cls), date },
            present,
        });
    });

    // QR fixo para imprimir na recepção
    app.get('/api/admin/qr-fixed', adminOnly, (req, res) => {
        res.json({ code: fixedCode(), version: fixedVersion() });
    });
    app.post('/api/admin/qr-fixed/regenerate', adminOnly, (req, res) => {
        const next = String(toInt(fixedVersion(), 1) + 1);
        db.prepare(`UPDATE settings SET value = ? WHERE key = 'qr_fixed_version'`).run(next);
        res.json({ code: fixedCode(), version: next });
    });

    // Aluno escaneou um QR: marca presença na aula que está acontecendo
    app.post('/api/app/qr-checkin', qrLimiter, protect, (req, res) => {
        if (req.user.role !== 'aluno') throw new HttpError(400, 'Esse QR é para os alunos. A chamada do professor fica na aba Chamada.');
        const parsed = parseCode(req.body?.code);
        if (!parsed) { qrLimiter.fail(req); throw new HttpError(400, 'QR inválido. Escaneie o QR da academia.'); }

        const t = now();
        const mine = db.prepare('SELECT status FROM checkins WHERE class_id = ? AND date = ? AND user_id = ?');
        let cls;
        if (parsed.kind === 'class') {
            if (parsed.date !== t.date) throw new HttpError(400, 'Esse QR é de outro dia');
            const step = qrStep();
            if (parsed.step > step + 1 || parsed.step < step - QR_VALID_STEPS) throw new HttpError(400, 'Esse QR expirou. Escaneie de novo o QR da tela.');
            cls = classById(parsed.classId);
            if (!cls || !cls.active || cls.weekday !== weekdayOf(t.date)) throw new HttpError(404, 'Aula não encontrada');
            if (!qrOpen(cls, t)) throw new HttpError(400, 'Essa aula não está acontecendo agora');
        } else {
            if (parsed.version !== fixedVersion()) throw new HttpError(400, 'Esse QR foi substituído. Peça o novo na recepção.');
            const open = db.prepare(`SELECT c.*, u.name AS professor_name FROM classes c LEFT JOIN users u ON u.id = c.professor_id
                                     WHERE c.active = 1 AND c.weekday = ? ORDER BY c.start_time`).all(weekdayOf(t.date))
                .filter((c) => qrOpen(c, t));
            if (!open.length) throw new HttpError(400, `Nenhuma aula agora. O QR funciona de ${QR_OPEN_BEFORE} min antes até o fim de cada aula.`);
            const wanted = toInt(req.body?.class_id, null);
            const confirmed = open.filter((c) => ['going', 'present'].includes(mine.get(c.id, t.date, req.user.id)?.status));
            cls = open.find((c) => c.id === wanted) || (open.length === 1 ? open[0] : confirmed.length === 1 ? confirmed[0] : null);
            // duas turmas ao mesmo tempo e o aluno não confirmou nenhuma: ele escolhe no app
            if (!cls) return res.json({ choose: open.map(classView), date: t.date });
        }

        const session = { ...classView(cls), date: t.date };
        if (mine.get(cls.id, t.date, req.user.id)?.status === 'present') return res.json({ ok: true, already: true, session });
        db.prepare(`INSERT INTO checkins (class_id, date, user_id, status, marked_by, via) VALUES (?, ?, ?, 'present', ?, 'qr')
                    ON CONFLICT (class_id, date, user_id)
                    DO UPDATE SET status = 'present', marked_by = excluded.marked_by, via = 'qr', updated_at = CURRENT_TIMESTAMP`)
            .run(cls.id, t.date, req.user.id, req.user.id);
        res.status(201).json({ ok: true, already: false, session });
    });
};
