// Conexão SQLite (singleton): cria o banco, aplica schema/migração e seed.

const { DatabaseSync } = require('node:sqlite');
const path     = require('path');
const fs       = require('fs');
require('dotenv').config();

// Caminho do banco vem do .env (DB_PATH)
const dbPath = path.resolve(__dirname, '..', process.env.DB_PATH || './database/banco.db');

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// node:sqlite é nativo, sem dependência C++
const db = new DatabaseSync(dbPath);

// Aplica o schema (idempotente: usa IF NOT EXISTS).
const schemaPath = path.resolve(__dirname, '..', 'database', 'schema.sql');
if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    db.exec(schema);
    console.log('✅ Banco de dados inicializado com sucesso.');
} else {
    console.warn('⚠️  Arquivo schema.sql não encontrado. Certifique-se de que ele existe em /database/.');
}

// Migração leve: schema.sql não adiciona colunas a tabelas já existentes.
const colunasUsuarios = db.prepare('PRAGMA table_info(usuarios)').all();
if (!colunasUsuarios.some((c) => c.name === 'deve_trocar_senha')) {
    db.exec('ALTER TABLE usuarios ADD COLUMN deve_trocar_senha INTEGER NOT NULL DEFAULT 0');
}

// Seed só com o banco vazio. Senhas vêm de SEED_*; em produção é ignorado sem credencial inicial.
const bcrypt = require('bcryptjs');
const { ehPlaceholder } = require('../utils/validacao');
const emProducao = process.env.NODE_ENV === 'production';

try {
    const totalUsuarios = db.prepare('SELECT COUNT(*) as total FROM usuarios').get();
    if (!totalUsuarios || totalUsuarios.total === 0) {
        const senhaGestor = ehPlaceholder(process.env.SEED_GESTOR_SENHA) ? null : process.env.SEED_GESTOR_SENHA;
        const senhaColab  = ehPlaceholder(process.env.SEED_COLABORADOR_SENHA) ? null : process.env.SEED_COLABORADOR_SENHA;

        if (emProducao && !senhaGestor) {
            console.warn('⚠️ Seed ignorado em produção: defina SEED_GESTOR_SENHA no .env.');
        } else {
            const seedPath = path.resolve(__dirname, '..', 'database', 'seed.sql');
            if (fs.existsSync(seedPath)) {
                db.exec(fs.readFileSync(seedPath, 'utf-8'));
            }

            const gestorEmail = process.env.SEED_GESTOR_EMAIL || 'gestor@empresa.com';
            const colabEmail  = process.env.SEED_COLABORADOR_EMAIL || 'colaborador@empresa.com';
            const troca = emProducao ? 1 : 0;

            // Sobrescreve com as senhas do ambiente (padrão local em dev).
            db.prepare('UPDATE usuarios SET email = ?, senha_hash = ?, deve_trocar_senha = ? WHERE email = ?')
                .run(gestorEmail, bcrypt.hashSync(senhaGestor || 'gestor123', 10), troca, 'gestor@empresa.com');
            db.prepare('UPDATE usuarios SET email = ?, senha_hash = ?, deve_trocar_senha = ? WHERE email = ?')
                .run(colabEmail, bcrypt.hashSync(senhaColab || 'senha123', 10), troca, 'colaborador@empresa.com');
            db.prepare('UPDATE usuarios SET senha_hash = ?, deve_trocar_senha = ? WHERE email = ?')
                .run(bcrypt.hashSync(senhaColab || 'senha123', 10), troca, 'bruno@empresa.com');

            console.log('✅ Dados de teste (seed.sql) carregados com sucesso.');
        }
    }
} catch (e) {
    console.warn('⚠️ Não foi possível verificar ou carregar os dados de teste:', e.message);
}

// SQLite desativa FK por padrão; ativa a cada conexão.
db.exec('PRAGMA foreign_keys = ON');

// WAL permite leitura durante escrita; busy_timeout evita SQLITE_BUSY em escritas concorrentes.
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA busy_timeout = 5000');

module.exports = db;
