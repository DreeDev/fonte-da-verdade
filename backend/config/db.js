// ============================================================
// config/db.js - Conexão com o Banco de Dados SQLite
//
// Padrão Singleton: garante que apenas UMA conexão com o banco
// seja criada e reutilizada em toda a aplicação.
//
// Na primeira execução, cria automaticamente o arquivo .db
// e executa o schema.sql para criar as tabelas.
// ============================================================

const { DatabaseSync } = require('node:sqlite');
const path     = require('path');
const fs       = require('fs');
require('dotenv').config();

// Caminho do arquivo do banco (definido no .env, ex: ./database/banco.db)
const dbPath = path.resolve(__dirname, '..', process.env.DB_PATH || './database/banco.db');

// Garante que a pasta do banco existe antes de tentar criar o arquivo
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// Cria (ou abre) o banco de dados SQLite nativo (sem dependência C++)
const db = new DatabaseSync(dbPath);

// ---- Inicialização automática do schema ----
// Executa o schema.sql apenas se as tabelas ainda não existirem.
// Isso evita erros ao reiniciar o servidor.
const schemaPath = path.resolve(__dirname, '..', 'database', 'schema.sql');
if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    db.exec(schema);
    console.log('✅ Banco de dados inicializado com sucesso.');
} else {
    console.warn('⚠️  Arquivo schema.sql não encontrado. Certifique-se de que ele existe em /database/.');
}

// ---- Inicialização automática do seed (dados de teste) ----
// Se não houver nenhum usuário cadastrado no banco, roda o seed.sql automaticamente.
try {
    const totalUsuarios = db.prepare('SELECT COUNT(*) as total FROM usuarios').get();
    if (!totalUsuarios || totalUsuarios.total === 0) {
        const seedPath = path.resolve(__dirname, '..', 'database', 'seed.sql');
        if (fs.existsSync(seedPath)) {
            const seed = fs.readFileSync(seedPath, 'utf-8');
            db.exec(seed);
            console.log('✅ Dados de teste (seed.sql) carregados com sucesso.');
        }
    }

    // Garante que os hashes de teste sejam gerados dinamicamente com bcryptjs,
    // prevenindo erros de digitação, corrupção de caracteres ou hashes inválidos no SQL.
    const bcrypt = require('bcryptjs');
    const hashGestor = bcrypt.hashSync('gestor123', 10);
    const hashColaborador = bcrypt.hashSync('senha123', 10);

    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE email = ?').run(hashGestor, 'gestor@empresa.com');
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE email = ?').run(hashColaborador, 'colaborador@empresa.com');
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE email = ?').run(hashColaborador, 'bruno@empresa.com');
    console.log('✅ Hashes das senhas de teste validados com sucesso.');

} catch (e) {
    console.warn('⚠️ Não foi possível verificar ou carregar os dados de teste:', e.message);
}

// Ativa as chaves estrangeiras para cada conexão (SQLite desativa por padrão)
db.exec('PRAGMA foreign_keys = ON');

// Ativa o modo WAL (Write-Ahead Logging) para permitir leituras simultâneas durante escritas
// e define busy_timeout de 5000ms para enfileirar escritas concorrentes sem erro SQLITE_BUSY
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA busy_timeout = 5000');

// Exporta a instância única do banco para ser usada nos Models
module.exports = db;
