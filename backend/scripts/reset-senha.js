'use strict';
// Uso: npm run reset-senha -- <usuario> <nova-senha>
const path = require('path');
const bcrypt = require('bcryptjs');
const { DatabaseSync } = require('node:sqlite');

const [username, password] = process.argv.slice(2);
if (!username || !password || password.length < 8) {
    console.error('Uso: npm run reset-senha -- <usuario> <nova-senha (mín. 8 caracteres)>');
    process.exit(1);
}

const db = new DatabaseSync(path.join(__dirname, '..', 'data', 'maisteam.db'));
const hash = bcrypt.hashSync(password, 10);
const existing = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(username);
if (existing) {
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, existing.id);
    console.log(`✅ Senha de "${username}" alterada.`);
} else {
    db.prepare('INSERT INTO users (username, password, isAdmin) VALUES (?, ?, 1)').run(username, hash);
    console.log(`✅ Usuário "${username}" criado.`);
}
db.close();
