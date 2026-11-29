'use strict';
// Login, cadastro de aluno, perfil e senha.

const {
    db, bcrypt, HttpError, clean, normalizePhone, parseModalities, removeUpload, upload,
    findUser, signToken, protect, staffOnly, rateLimiter,
} = require('../core');

const loginLimiter = rateLimiter(10, 15 * 60 * 1000);
const registerLimiter = rateLimiter(5, 60 * 60 * 1000);

function validatePassword(pw) {
    if (typeof pw !== 'string' || pw.length < 6) throw new HttpError(400, 'A senha precisa ter pelo menos 6 caracteres');
}

function validateEmail(email) {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'E-mail inválido');
}

module.exports = (app) => {
    app.post('/api/auth/login', loginLimiter, (req, res) => {
        const raw = clean(req.body?.username);
        const password = req.body?.password;
        // aceita o usuário (admin) ou o telefone (alunos e professores)
        const phone = normalizePhone(raw);
        const user = raw && (
            db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(raw) ||
            (phone && db.prepare('SELECT * FROM users WHERE username = ? OR phone = ?').get(phone, phone))
        );

        if (!user || typeof password !== 'string' || !bcrypt.compareSync(password, user.password)) {
            loginLimiter.fail(req);
            throw new HttpError(401, 'Telefone/usuário ou senha inválidos');
        }
        if (!user.active) throw new HttpError(403, 'Sua conta está desativada. Fale com a academia.');

        loginLimiter.reset(req);
        res.json({ token: signToken(user), user: findUser(user.id) });
    });

    app.post('/api/auth/register', registerLimiter, (req, res) => {
        const b = req.body || {};
        const name = clean(b.name);
        const phone = normalizePhone(b.phone);
        const email = clean(b.email);

        if (!name || name.length < 3) throw new HttpError(400, 'Informe seu nome completo');
        if (!phone) throw new HttpError(400, 'Informe um celular com DDD, ex: (35) 99999-9999');
        validateEmail(email);
        validatePassword(b.password);
        if (!b.accept) throw new HttpError(400, 'Confirme que tem 14 anos ou autorização dos responsáveis');
        if (db.prepare('SELECT 1 FROM users WHERE username = ? OR phone = ?').get(phone, phone)) {
            throw new HttpError(409, 'Esse celular já tem conta. Faça login.');
        }

        const r = db.prepare(`INSERT INTO users (username, password, isAdmin, role, name, phone, email, modalities)
                              VALUES (?, ?, 0, 'aluno', ?, ?, ?, ?)`)
            .run(phone, bcrypt.hashSync(b.password, 10), name, phone, email, parseModalities(b.modalities));
        const user = findUser(r.lastInsertRowid);
        res.status(201).json({ token: signToken(user), user });
    });

    app.get('/api/auth/me', protect, (req, res) => res.json({ user: req.user }));

    app.put('/api/auth/password', protect, (req, res) => {
        const { currentPassword, newPassword } = req.body || {};
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
        if (typeof currentPassword !== 'string' || !bcrypt.compareSync(currentPassword, user.password)) {
            throw new HttpError(400, 'Senha atual incorreta');
        }
        const min = user.role === 'aluno' ? 6 : 8;
        if (typeof newPassword !== 'string' || newPassword.length < min) {
            throw new HttpError(400, `A nova senha precisa ter pelo menos ${min} caracteres`);
        }
        db.prepare('UPDATE users SET password = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), user.id);
        res.json({ message: 'Senha alterada!' });
    });

    // Perfil do próprio usuário
    app.put('/api/me', protect, (req, res) => {
        const b = req.body || {};
        const u = req.user;
        const name = b.name !== undefined ? clean(b.name) : u.name;
        if (!name || name.length < 3) throw new HttpError(400, 'Informe seu nome completo');

        let phone = u.phone;
        if (b.phone !== undefined) {
            phone = normalizePhone(b.phone);
            if (!phone) throw new HttpError(400, 'Celular inválido');
            const taken = db.prepare('SELECT id FROM users WHERE (username = ? OR phone = ?) AND id <> ?').get(phone, phone, u.id);
            if (taken) throw new HttpError(409, 'Esse celular já está em outra conta');
        }
        const email = b.email !== undefined ? clean(b.email) : u.email;
        validateEmail(email);
        const modalities = b.modalities !== undefined ? parseModalities(b.modalities) : u.modalities;

        const isStaff = u.role !== 'aluno';
        const belt = isStaff && b.belt !== undefined ? clean(b.belt) : u.belt;
        const bio = isStaff && b.bio !== undefined ? clean(b.bio) : u.bio;
        // aluno e professor entram pelo telefone; o admin mantém o usuário dele
        const username = u.role === 'admin' ? u.username : phone;

        db.prepare('UPDATE users SET name = ?, phone = ?, username = ?, email = ?, modalities = ?, belt = ?, bio = ? WHERE id = ?')
            .run(name, phone, username, email, modalities, belt, bio, u.id);
        res.json({ user: findUser(u.id) });
    });

    // Foto do professor (aparece no site)
    app.post('/api/me/photo', staffOnly, upload.single('photo'), (req, res) => {
        if (!req.file) throw new HttpError(400, 'Escolha uma foto');
        const url = `/uploads/${req.file.filename}`;
        db.prepare('UPDATE users SET photo_url = ? WHERE id = ?').run(url, req.user.id);
        removeUpload(req.user.photo_url);
        res.json({ user: findUser(req.user.id) });
    });
};
