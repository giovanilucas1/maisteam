'use strict';
// Grade de aulas, equipe (professores no site) e cadastro de professores/alunos pelo admin.

const {
    db, bcrypt, HttpError, MODALITIES, toBool, toInt, clean, normalizePhone, parseModalities, HHMM, toMinutes,
    removeUpload, upload, PUBLIC_USER_FIELDS, findUser, adminOnly, staffOnly,
} = require('../core');

const CLASS_SELECT = `
    SELECT c.id, c.modality, c.weekday, c.start_time, c.end_time, c.capacity, c.active, c.professor_id,
           u.name AS professor_name
    FROM classes c LEFT JOIN users u ON u.id = c.professor_id`;

const findClass = (id) => db.prepare(`${CLASS_SELECT} WHERE c.id = ?`).get(toInt(id, -1));

module.exports = (app) => {
    // ==================== PÚBLICO ====================
    app.get('/api/modalities', (req, res) => res.json(MODALITIES));

    app.get('/api/classes', (req, res) => {
        res.json(db.prepare(`${CLASS_SELECT} WHERE c.active = 1 ORDER BY c.weekday, c.start_time`).all());
    });

    app.get('/api/team', (req, res) => {
        res.json(db.prepare(`SELECT id, name, belt, bio, photo_url, modalities FROM users
                             WHERE role IN ('professor', 'admin') AND active = 1 AND show_on_site = 1
                             ORDER BY name`).all());
    });

    // ==================== AULAS (admin) ====================
    // professores e admin montam a grade (pelo app ou pelo painel)
    app.get('/api/staff/professors', staffOnly, (req, res) => {
        res.json(db.prepare(`SELECT id, name FROM users WHERE role IN ('professor', 'admin') AND active = 1 ORDER BY name COLLATE NOCASE`).all());
    });

    app.get('/api/admin/classes', staffOnly, (req, res) => {
        res.json(db.prepare(`${CLASS_SELECT} ORDER BY c.weekday, c.start_time`).all());
    });

    function classFields(b, current = {}) {
        const modality = b.modality ?? current.modality;
        if (!MODALITIES[modality]) throw new HttpError(400, 'Modalidade inválida');

        const weekday = toInt(b.weekday ?? current.weekday, -1);
        if (weekday < 0 || weekday > 6) throw new HttpError(400, 'Dia da semana inválido');

        const start = b.start_time ?? current.start_time;
        const end = b.end_time ?? current.end_time;
        if (!HHMM.test(start || '') || !HHMM.test(end || '')) throw new HttpError(400, 'Horário inválido (use HH:MM)');
        if (toMinutes(end) <= toMinutes(start)) throw new HttpError(400, 'O fim precisa ser depois do início');

        let professorId = b.professor_id !== undefined ? toInt(b.professor_id, null) : current.professor_id ?? null;
        if (professorId) {
            const p = db.prepare(`SELECT id FROM users WHERE id = ? AND role IN ('professor', 'admin')`).get(professorId);
            if (!p) throw new HttpError(400, 'Professor inválido');
        } else {
            professorId = null;
        }

        let capacity = b.capacity !== undefined ? toInt(b.capacity, null) : current.capacity ?? null;
        if (capacity !== null && capacity < 1) capacity = null;

        return { modality, weekday, start, end, professorId, capacity, active: toBool(b.active, current.active ?? 1) };
    }

    app.post('/api/admin/classes', staffOnly, (req, res) => {
        const f = classFields(req.body || {});
        const r = db.prepare(`INSERT INTO classes (modality, weekday, start_time, end_time, professor_id, capacity, active)
                              VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(f.modality, f.weekday, f.start, f.end, f.professorId, f.capacity, f.active);
        res.status(201).json(findClass(r.lastInsertRowid));
    });

    app.put('/api/admin/classes/:id', staffOnly, (req, res) => {
        const current = findClass(req.params.id);
        if (!current) throw new HttpError(404, 'Aula não encontrada');
        const f = classFields(req.body || {}, current);
        db.prepare(`UPDATE classes SET modality = ?, weekday = ?, start_time = ?, end_time = ?, professor_id = ?, capacity = ?, active = ?
                    WHERE id = ?`)
            .run(f.modality, f.weekday, f.start, f.end, f.professorId, f.capacity, f.active, current.id);
        res.json(findClass(current.id));
    });

    app.delete('/api/admin/classes/:id', staffOnly, (req, res) => {
        const current = findClass(req.params.id);
        if (!current) throw new HttpError(404, 'Aula não encontrada');
        db.prepare('DELETE FROM classes WHERE id = ?').run(current.id); // check-ins saem junto (CASCADE)
        res.json({ message: 'Aula removida' });
    });

    // ==================== PESSOAS (admin) ====================
    app.get('/api/admin/users', adminOnly, (req, res) => {
        const role = req.query.role === 'professor' ? 'professor' : 'aluno';
        const rows = db.prepare(`
            SELECT ${PUBLIC_USER_FIELDS.split(', ').map((f) => 'u.' + f).join(', ')},
                   (SELECT COUNT(*) FROM checkins k WHERE k.user_id = u.id AND k.status = 'present') AS presences,
                   (SELECT MAX(date) FROM checkins k WHERE k.user_id = u.id AND k.status = 'present') AS last_present
            FROM users u WHERE u.role = ? ORDER BY u.active DESC, u.name COLLATE NOCASE`).all(role);
        res.json(rows);
    });

    function userFields(req, current = {}) {
        const b = req.body || {};
        const role = current.role || (b.role === 'professor' ? 'professor' : 'aluno');

        const name = b.name !== undefined ? clean(b.name) : current.name;
        if (!name || name.length < 3) throw new HttpError(400, 'Informe o nome completo');

        const phone = b.phone !== undefined ? normalizePhone(b.phone) : current.phone;
        if (!phone) throw new HttpError(400, 'Celular inválido (DDD + número)');
        const taken = db.prepare('SELECT id FROM users WHERE (username = ? OR phone = ?) AND id <> ?').get(phone, phone, current.id ?? -1);
        if (taken) throw new HttpError(409, 'Esse celular já está em outra conta');

        const email = b.email !== undefined ? clean(b.email) : current.email ?? null;
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'E-mail inválido');

        let password = null;
        if (b.password) {
            if (String(b.password).length < 6) throw new HttpError(400, 'A senha precisa ter pelo menos 6 caracteres');
            password = bcrypt.hashSync(String(b.password), 10);
        } else if (!current.id) {
            throw new HttpError(400, 'Defina uma senha inicial');
        }

        let photo = current.photo_url ?? null;
        if (req.file) photo = `/uploads/${req.file.filename}`;
        else if (b.removePhoto === '1') photo = null;

        return {
            role, name, phone, email, password, photo,
            modalities: b.modalities !== undefined ? parseModalities(b.modalities) : current.modalities ?? '',
            belt: b.belt !== undefined ? clean(b.belt) : current.belt ?? null,
            bio: b.bio !== undefined ? clean(b.bio) : current.bio ?? null,
            show: toBool(b.show_on_site, current.show_on_site ?? (role === 'professor' ? 1 : 0)),
            active: toBool(b.active, current.active ?? 1),
        };
    }

    app.post('/api/admin/users', adminOnly, upload.single('photo'), (req, res) => {
        const f = userFields(req);
        const r = db.prepare(`INSERT INTO users (username, password, isAdmin, role, name, phone, email, modalities, belt, bio, photo_url, show_on_site, active)
                              VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(f.phone, f.password, f.role, f.name, f.phone, f.email, f.modalities, f.belt, f.bio, f.photo, f.show, f.active);
        res.status(201).json(findUser(r.lastInsertRowid));
    });

    app.put('/api/admin/users/:id', adminOnly, upload.single('photo'), (req, res) => {
        const current = findUser(req.params.id);
        if (!current || current.role === 'admin') throw new HttpError(404, 'Pessoa não encontrada');
        const f = userFields(req, current);
        db.prepare(`UPDATE users SET username = ?, name = ?, phone = ?, email = ?, modalities = ?, belt = ?, bio = ?,
                    photo_url = ?, show_on_site = ?, active = ? WHERE id = ?`)
            .run(f.phone, f.name, f.phone, f.email, f.modalities, f.belt, f.bio, f.photo, f.show, f.active, current.id);
        if (f.password) db.prepare('UPDATE users SET password = ? WHERE id = ?').run(f.password, current.id);
        if (current.photo_url !== f.photo) removeUpload(current.photo_url);
        res.json(findUser(current.id));
    });

    app.delete('/api/admin/users/:id', adminOnly, (req, res) => {
        const current = findUser(req.params.id);
        if (!current || current.role === 'admin') throw new HttpError(404, 'Pessoa não encontrada');
        db.prepare('DELETE FROM users WHERE id = ?').run(current.id); // check-ins saem junto; aulas ficam sem professor
        removeUpload(current.photo_url);
        res.json({ message: 'Conta removida' });
    });
};
