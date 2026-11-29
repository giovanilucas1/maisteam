'use strict';
// Conteúdo do site: configurações de contato, patrocinadores e galeria.

const {
    db, HttpError, toBool, toInt, clean, isHttpUrl, youtubeId, removeUpload, upload, adminOnly, SETTING_KEYS,
} = require('../core');

module.exports = (app) => {
    // ==================== CONFIGURAÇÕES ====================
    function readSettings() {
        const out = {};
        for (const row of db.prepare('SELECT key, value FROM settings').all()) {
            if (SETTING_KEYS.includes(row.key)) out[row.key] = row.value || '';
        }
        return out;
    }

    app.get('/api/settings', (req, res) => res.json(readSettings()));

    app.put('/api/settings', adminOnly, (req, res) => {
        const body = req.body || {};
        const updates = {};
        for (const key of SETTING_KEYS) {
            if (body[key] === undefined) continue;
            let value = String(body[key] ?? '').trim();
            if (key === 'whatsapp') {
                value = value.replace(/\D/g, '');
                if (value && value.length <= 11) value = '55' + value;
                if (value && (value.length < 12 || value.length > 13)) {
                    throw new HttpError(400, 'WhatsApp inválido. Use DDD + número, ex: (35) 99999-9999');
                }
            }
            if (['instagram', 'facebook', 'youtube'].includes(key) && value && !isHttpUrl(value)) {
                throw new HttpError(400, `Link do ${key} precisa começar com https://`);
            }
            updates[key] = value;
        }
        const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
        for (const [key, value] of Object.entries(updates)) stmt.run(key, value);
        res.json(readSettings());
    });

    // ==================== PATROCINADORES ====================
    const findSponsor = (id) => db.prepare('SELECT * FROM sponsors WHERE id = ?').get(toInt(id, -1));

    app.get('/api/sponsors', (req, res) => {
        res.json(db.prepare('SELECT id, name, logoUrl, link FROM sponsors WHERE active = 1 ORDER BY order_num, id').all());
    });

    app.get('/api/sponsors/admin', adminOnly, (req, res) => {
        res.json(db.prepare('SELECT * FROM sponsors ORDER BY order_num, id').all());
    });

    function sponsorFields(req, current = {}) {
        const b = req.body || {};
        const name = b.name !== undefined ? clean(b.name) : current.name;
        if (!name) throw new HttpError(400, 'Informe o nome do patrocinador');

        const link = b.link !== undefined ? clean(b.link) : current.link ?? null;
        if (link && !isHttpUrl(link)) throw new HttpError(400, 'O link precisa começar com http:// ou https://');

        let logoUrl = current.logoUrl ?? null;
        if (req.file) logoUrl = `/uploads/${req.file.filename}`;
        else if (b.removeLogo === '1' || b.removeLogo === true) logoUrl = null;
        else if (b.logoUrl !== undefined && clean(b.logoUrl) !== logoUrl) {
            logoUrl = clean(b.logoUrl);
            if (logoUrl && !isHttpUrl(logoUrl)) throw new HttpError(400, 'A URL do logo precisa começar com http:// ou https://');
        }

        return {
            name, link, logoUrl,
            active: toBool(b.active, current.active ?? 1),
            order_num: toInt(b.order, current.order_num ?? 0),
        };
    }

    app.post('/api/sponsors', adminOnly, upload.single('logo'), (req, res) => {
        const f = sponsorFields(req);
        const r = db.prepare('INSERT INTO sponsors (name, logoUrl, link, active, order_num) VALUES (?, ?, ?, ?, ?)')
            .run(f.name, f.logoUrl, f.link, f.active, f.order_num);
        res.status(201).json(findSponsor(r.lastInsertRowid));
    });

    app.put('/api/sponsors/:id', adminOnly, upload.single('logo'), (req, res) => {
        const current = findSponsor(req.params.id);
        if (!current) throw new HttpError(404, 'Patrocinador não encontrado');
        const f = sponsorFields(req, current);
        db.prepare('UPDATE sponsors SET name = ?, logoUrl = ?, link = ?, active = ?, order_num = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(f.name, f.logoUrl, f.link, f.active, f.order_num, current.id);
        if (current.logoUrl !== f.logoUrl) removeUpload(current.logoUrl);
        res.json(findSponsor(current.id));
    });

    app.delete('/api/sponsors/:id', adminOnly, (req, res) => {
        const current = findSponsor(req.params.id);
        if (!current) throw new HttpError(404, 'Patrocinador não encontrado');
        db.prepare('DELETE FROM sponsors WHERE id = ?').run(current.id);
        removeUpload(current.logoUrl);
        res.json({ message: 'Patrocinador removido' });
    });

    // ==================== GALERIA ====================
    const findGallery = (id) => db.prepare('SELECT * FROM gallery WHERE id = ?').get(toInt(id, -1));

    app.get('/api/gallery', (req, res) => {
        res.json(db.prepare('SELECT id, type, title, description, url FROM gallery WHERE active = 1 ORDER BY order_num, id DESC').all());
    });

    app.get('/api/gallery/admin', adminOnly, (req, res) => {
        res.json(db.prepare('SELECT * FROM gallery ORDER BY order_num, id DESC').all());
    });

    function galleryFields(req, current = {}) {
        const b = req.body || {};
        const type = b.type !== undefined ? b.type : current.type;
        if (type !== 'image' && type !== 'video') throw new HttpError(400, 'Tipo inválido');

        const title = b.title !== undefined ? clean(b.title) : current.title;
        if (!title) throw new HttpError(400, 'Informe o título');

        let url = current.url;
        if (type === 'image') {
            if (req.file) url = `/uploads/${req.file.filename}`;
            else if (current.type !== 'image') url = null;
            if (!url) throw new HttpError(400, 'Escolha uma imagem');
        } else {
            if (b.url !== undefined) url = clean(b.url);
            if (!youtubeId(url)) throw new HttpError(400, 'Link do YouTube inválido');
        }

        return {
            type, title, url,
            description: b.description !== undefined ? clean(b.description) : current.description ?? null,
            active: toBool(b.active, current.active ?? 1),
            order_num: toInt(b.order, current.order_num ?? 0),
        };
    }

    app.post('/api/gallery', adminOnly, upload.single('image'), (req, res) => {
        const f = galleryFields(req);
        const r = db.prepare('INSERT INTO gallery (type, title, description, url, active, order_num) VALUES (?, ?, ?, ?, ?, ?)')
            .run(f.type, f.title, f.description, f.url, f.active, f.order_num);
        res.status(201).json(findGallery(r.lastInsertRowid));
    });

    app.put('/api/gallery/:id', adminOnly, upload.single('image'), (req, res) => {
        const current = findGallery(req.params.id);
        if (!current) throw new HttpError(404, 'Item não encontrado');
        const f = galleryFields(req, current);
        db.prepare('UPDATE gallery SET type = ?, title = ?, description = ?, url = ?, active = ?, order_num = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(f.type, f.title, f.description, f.url, f.active, f.order_num, current.id);
        if (current.url !== f.url) removeUpload(current.url);
        res.json(findGallery(current.id));
    });

    app.delete('/api/gallery/:id', adminOnly, (req, res) => {
        const current = findGallery(req.params.id);
        if (!current) throw new HttpError(404, 'Item não encontrado');
        db.prepare('DELETE FROM gallery WHERE id = ?').run(current.id);
        removeUpload(current.url);
        res.json({ message: 'Item removido' });
    });
};
