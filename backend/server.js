'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const { PORT, UPLOADS_DIR, FRONTEND_DIR, db } = require('./src/core');

const app = express();
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY);
app.disable('x-powered-by');
app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});
app.use(express.json({ limit: '1mb' }));

// ==================== API ====================
require('./src/routes/auth')(app);
require('./src/routes/content')(app);
require('./src/routes/academy')(app);
require('./src/routes/attendance')(app);
app.use('/api', (req, res) => res.status(404).json({ message: 'Rota da API não encontrada' }));

// ==================== ARQUIVOS ESTÁTICOS ====================
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d', immutable: true }));

// HTML/CSS/JS revalidam a cada acesso (ETag: sem mudança = 304, barato), para
// uma versão nova aparecer na hora. Imagens podem ficar 1h em cache.
app.use(express.static(FRONTEND_DIR, {
    extensions: ['html'],
    maxAge: '1h',
    setHeaders: (res, file) => {
        if (/\.(html|css|js)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
        if (file.endsWith('.webmanifest')) res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    },
}));

app.use((req, res) => {
    if (req.method !== 'GET') return res.status(404).end();
    res.setHeader('Cache-Control', 'no-cache');
    // o app do aluno é uma SPA própria em /app
    const page = req.path.startsWith('/app') ? path.join('app', 'index.html') : 'index.html';
    res.sendFile(path.join(FRONTEND_DIR, page));
});

// ==================== ERROS ====================
app.use((err, req, res, next) => {
    if (req.file) fs.rm(req.file.path, { force: true }, () => {});

    let status = err.status || 500;
    let message = err.message;
    if (err instanceof multer.MulterError) {
        status = 400;
        message = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo muito grande (máximo 10 MB)' : 'Erro no upload do arquivo';
    } else if (err.type === 'entity.parse.failed') {
        status = 400;
        message = 'JSON inválido';
    } else if (status >= 500) {
        console.error(err);
        message = 'Erro interno do servidor';
    }
    res.status(status).json({ message });
});

// ==================== START ====================
const server = app.listen(PORT, () => {
    console.log(`🥊 Mais Team rodando em http://localhost:${PORT}  (app do aluno: /app)`);
});

function shutdown() {
    server.close(() => {
        db.close();
        process.exit(0);
    });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
