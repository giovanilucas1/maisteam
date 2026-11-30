'use strict';
// Configuração, banco, utilitários, upload e autenticação compartilhados pelas rotas.

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* .env é opcional */ }

// ==================== CONFIG ====================
const PORT = Number(process.env.PORT) || 5000;
const TZ = process.env.TZ_ACADEMIA || 'America/Sao_Paulo';
const DATA_DIR = path.join(ROOT, 'data');
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const FRONTEND_DIR = path.join(ROOT, '..', 'frontend');
const DB_FILE = path.join(DATA_DIR, 'maisteam.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadJwtSecret() {
    if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
    const file = path.join(DATA_DIR, 'jwt_secret');
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
    const secret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, secret, { mode: 0o600 });
    return secret;
}
const JWT_SECRET = loadJwtSecret();
// Chave própria dos QR codes de presença (derivada da chave dos logins).
const QR_KEY = crypto.createHmac('sha256', JWT_SECRET).update('qr-checkin').digest();

// ==================== MODALIDADES ====================
const MODALITIES = { muay: 'Muay Thai', kids: 'Muay Thai Kids', fem: 'Muay Thai Feminino', spar: 'Sparring' };
const ROLES = ['admin', 'professor', 'aluno'];

// ==================== BANCO ====================
const db = new DatabaseSync(DB_FILE);
db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        isAdmin BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sponsors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        logoUrl TEXT,
        link TEXT,
        active BOOLEAN DEFAULT 1,
        order_num INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS gallery (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        url TEXT NOT NULL,
        active BOOLEAN DEFAULT 1,
        order_num INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
    );

    CREATE TABLE IF NOT EXISTS classes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        modality TEXT NOT NULL,
        weekday INTEGER NOT NULL,          -- 0 = domingo ... 6 = sábado
        start_time TEXT NOT NULL,          -- HH:MM
        end_time TEXT NOT NULL,            -- HH:MM
        professor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        capacity INTEGER,
        active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS checkins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        date TEXT NOT NULL,                -- YYYY-MM-DD
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'going', -- going | present | absent
        marked_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (class_id, date, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_checkins_session ON checkins (class_id, date);
    CREATE INDEX IF NOT EXISTS idx_checkins_user ON checkins (user_id, date);
`);

// Migração: colunas novas em users (bancos antigos só tinham username/password)
{
    const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
    const add = (def) => { if (!cols.includes(def.split(' ')[0])) db.exec(`ALTER TABLE users ADD COLUMN ${def}`); };
    add(`role TEXT NOT NULL DEFAULT 'admin'`);
    add('name TEXT');
    add('phone TEXT');
    add('email TEXT');
    add('modalities TEXT');
    add('belt TEXT');
    add('bio TEXT');
    add('photo_url TEXT');
    add('show_on_site INTEGER DEFAULT 0');
    add('active INTEGER DEFAULT 1');
}

// Migração: quem postou a foto na galeria (professor pelo app)
{
    const cols = db.prepare('PRAGMA table_info(gallery)').all().map((c) => c.name);
    if (!cols.includes('posted_by')) db.exec('ALTER TABLE gallery ADD COLUMN posted_by INTEGER REFERENCES users(id) ON DELETE SET NULL');
}

// Fotos do site que o professor troca pelo app (vazio = foto padrão do site)
const IMAGE_SLOTS = ['hero', 'muay', 'kids', 'fem'];

// Migração: de onde veio a presença ('qr' = o próprio aluno escaneou o QR da aula)
{
    const cols = db.prepare('PRAGMA table_info(checkins)').all().map((c) => c.name);
    if (!cols.includes('via')) db.exec('ALTER TABLE checkins ADD COLUMN via TEXT');
}

const SETTING_KEYS = ['whatsapp', 'instagram', 'facebook', 'youtube', 'address', 'mapsQuery'];
{
    const defaults = { address: 'Endereço da academia', mapsQuery: 'Brasil' };
    const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    for (const key of SETTING_KEYS) insert.run(key, defaults[key] ?? '');
    insert.run('qr_fixed_version', '1'); // interna: trocar invalida o QR impresso da recepção
}

// Grade inicial (depois é ajustada pelo painel, aba Horários)
if (db.prepare('SELECT COUNT(*) AS n FROM classes').get().n === 0) {
    const grid = {
        '07:00-08:00': ['muay', 'muay', 'muay', 'muay', 'muay'],
        '17:30-18:30': ['kids', 'fem', 'kids', 'fem', 'kids'],
        '19:00-20:30': ['muay', 'muay', 'muay', 'muay', 'spar'],
    };
    const ins = db.prepare('INSERT INTO classes (modality, weekday, start_time, end_time) VALUES (?, ?, ?, ?)');
    for (const [slot, mods] of Object.entries(grid)) {
        const [start, end] = slot.split('-');
        mods.forEach((mod, i) => ins.run(mod, i + 1, start, end));
    }
}

// Primeiro admin: senha vem de ADMIN_PASSWORD ou é gerada e mostrada uma única vez.
if (db.prepare(`SELECT COUNT(*) AS n FROM users WHERE role = 'admin'`).get().n === 0) {
    const username = process.env.ADMIN_USER || 'Admin';
    const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString('base64url');
    db.prepare(`INSERT INTO users (username, password, isAdmin, role, name) VALUES (?, ?, 1, 'admin', ?)`)
        .run(username, bcrypt.hashSync(password, 10), username);
    console.log(`✅ Admin criado: usuário "${username}"` +
        (process.env.ADMIN_PASSWORD ? ' (senha de ADMIN_PASSWORD)' : `, senha "${password}" — troque no painel`));
}

// ==================== HELPERS ====================
class HttpError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

const toBool = (v, fallback) => {
    if (v === undefined || v === null || v === '') return fallback;
    return v === true || v === 1 || v === '1' || v === 'true' || v === 'on' ? 1 : 0;
};
const toInt = (v, fallback) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : fallback;
};
const clean = (v) => (typeof v === 'string' ? v.trim() : v ?? null) || null;

function isHttpUrl(value) {
    try {
        const u = new URL(value);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

const YT_REGEX = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
const youtubeId = (url) => (url && url.match(YT_REGEX) || [])[1] || null;

/** Telefone só com dígitos, sem DDI 55 (10 ou 11 dígitos), ou null. */
function normalizePhone(value) {
    let d = String(value || '').replace(/\D/g, '');
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
    return d.length === 10 || d.length === 11 ? d : null;
}

function parseModalities(value) {
    const list = Array.isArray(value) ? value : String(value || '').split(',');
    return [...new Set(list.map((m) => String(m).trim()).filter((m) => MODALITIES[m]))].join(',');
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

// ----- datas no fuso da academia -----
function now() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(`${s}T12:00:00Z`));
function addDays(iso, n) {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}
const weekdayOf = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();

function removeUpload(url) {
    if (!url || !url.startsWith('/uploads/')) return;
    fs.rm(path.join(UPLOADS_DIR, path.basename(url)), { force: true }, () => {});
}

// ==================== UPLOAD ====================
const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' };
const upload = multer({
    storage: multer.diskStorage({
        destination: UPLOADS_DIR,
        filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${MIME_EXT[file.mimetype]}`),
    }),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (MIME_EXT[file.mimetype]) cb(null, true);
        else cb(new HttpError(400, 'Formato não suportado. Envie JPG, PNG, GIF ou WEBP.'));
    },
});

// ==================== AUTH ====================
const PUBLIC_USER_FIELDS = 'id, username, role, name, phone, email, modalities, belt, bio, photo_url, show_on_site, active, created_at';
const findUser = (id) => db.prepare(`SELECT ${PUBLIC_USER_FIELDS} FROM users WHERE id = ?`).get(toInt(id, -1));

function signToken(user) {
    return jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: user.role === 'aluno' ? '60d' : '7d' });
}

function protect(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Faça login para continuar' });
    try {
        const payload = jwt.verify(token, JWT_SECRET);
        const user = findUser(payload.id);
        if (!user || !user.active) return res.status(401).json({ message: 'Sessão inválida' });
        req.user = user;
        next();
    } catch {
        res.status(401).json({ message: 'Sessão expirada, faça login de novo' });
    }
}

const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) return res.status(403).json({ message: 'Sem permissão para isso' });
    next();
};
const adminOnly = [protect, requireRole('admin')];
const staffOnly = [protect, requireRole('admin', 'professor')];

// Limite simples de tentativas por IP (login e cadastro).
function rateLimiter(max, windowMs) {
    const hits = new Map();
    const limiter = (req, res, next) => {
        const t = Date.now();
        const entry = hits.get(req.ip);
        if (entry && entry.reset > t && entry.count >= max) {
            return res.status(429).json({ message: 'Muitas tentativas. Tente de novo em alguns minutos.' });
        }
        if (!entry || entry.reset <= t) hits.set(req.ip, { count: 0, reset: t + windowMs });
        next();
    };
    limiter.fail = (req) => { const e = hits.get(req.ip); if (e) e.count++; };
    limiter.reset = (req) => hits.delete(req.ip);
    return limiter;
}

module.exports = {
    QR_KEY, IMAGE_SLOTS, PORT, TZ, DATA_DIR, UPLOADS_DIR, FRONTEND_DIR, MODALITIES, ROLES, SETTING_KEYS,
    db, bcrypt, HttpError, toBool, toInt, clean, isHttpUrl, youtubeId, normalizePhone, parseModalities,
    HHMM, toMinutes, now, isISODate, addDays, weekdayOf, removeUpload, upload,
    PUBLIC_USER_FIELDS, findUser, signToken, protect, requireRole, adminOnly, staffOnly, rateLimiter,
};
