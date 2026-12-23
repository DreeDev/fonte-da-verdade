// Provisiona o primeiro administrador de forma idempotente.
// Entrada: argumentos > variáveis de ambiente > prompt interativo.
// Uso: npm run seed:admin
//      node scripts/seed_admin.js --email admin@empresa.com --senha "SenhaForte1!" --setor-nome TI

const path = require('path');
const fs   = require('fs');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const { validarEmail, validarSenhaForte } = require('../utils/validacao');

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const SCHEMA_PATH = path.resolve(__dirname, '..', 'database', 'schema.sql');

// Converte --chave valor em um objeto. Flags sem valor viram "true".
function lerArgumentos(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i++) {
        if (!argv[i].startsWith('--')) continue;
        const chave = argv[i].slice(2);
        const proximo = argv[i + 1];
        if (proximo && !proximo.startsWith('--')) {
            args[chave] = proximo;
            i++;
        } else {
            args[chave] = 'true';
        }
    }
    return args;
}

async function perguntar(pergunta) {
    const readline = require('readline/promises');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const resposta = await rl.question(pergunta);
    rl.close();
    return resposta.trim();
}

// Leitura de senha sem eco, para não deixar a senha visível no terminal.
function perguntarSenha(pergunta) {
    return new Promise((resolve) => {
        const stdin  = process.stdin;
        const stdout = process.stdout;

        stdout.write(pergunta);
        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding('utf8');

        let senha = '';
        const onData = (chunk) => {
            for (const ch of chunk) {
                if (ch === '\r' || ch === '\n') {
                    stdin.setRawMode(false);
                    stdin.pause();
                    stdin.removeListener('data', onData);
                    stdout.write('\n');
                    resolve(senha);
                    return;
                }
                if (ch === '\u0003') { // Ctrl+C
                    stdin.setRawMode(false);
                    stdout.write('\n');
                    process.exit(130);
                }
                if (ch === '\u007f' || ch === '\b') {
                    senha = senha.slice(0, -1);
                    continue;
                }
                senha += ch;
            }
        };
        stdin.on('data', onData);
    });
}

function falhar(mensagem) {
    console.error(`Erro: ${mensagem}`);
    return 1;
}

async function main() {
    const args = lerArgumentos(process.argv.slice(2));
    const env  = process.env;

    let nome      = args.nome  ?? env.ADMIN_NOME;
    let email     = args.email ?? env.ADMIN_EMAIL;
    let senha     = args.senha ?? env.ADMIN_SENHA;
    let setorId   = args['setor-id']   ?? env.SETOR_ID;
    let setorNome = args['setor-nome'] ?? env.SETOR_NOME;
    const perfilNome = args.perfil ?? env.ADMIN_PERFIL ?? 'Gestor';

    const dbPath = args.db
        ? path.resolve(args.db)
        : path.resolve(__dirname, '..', env.DB_PATH || './database/banco.db');

    // Complementa o que faltar via prompt, apenas em terminal interativo.
    if (process.stdin.isTTY) {
        if (!nome) nome = await perguntar('Nome do administrador: ');
        if (!email) email = await perguntar('E-mail: ');
        if (!setorId && !setorNome) setorNome = await perguntar('Setor (nome): ');
    }
    if (!senha) {
        if (process.stdin.isTTY) {
            senha = await perguntarSenha('Senha: ');
        }
    }

    const faltando = [];
    if (!nome) faltando.push('nome');
    if (!email) faltando.push('email');
    if (!senha) faltando.push('senha');
    if (!setorId && !setorNome) faltando.push('setor (SETOR_ID ou SETOR_NOME)');
    if (faltando.length) {
        return falhar(`faltando ${faltando.join(', ')}. Defina via argumento, variável de ambiente ou prompt interativo.`);
    }

    email = email.toLowerCase().trim();
    if (!validarEmail(email)) return falhar('e-mail inválido.');

    const politica = validarSenhaForte(senha);
    if (!politica.valida) return falhar(politica.mensagem);

    if (!fs.existsSync(path.dirname(dbPath))) {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }

    const db = new DatabaseSync(dbPath);
    try {
        db.exec('PRAGMA foreign_keys = ON');
        db.exec('PRAGMA busy_timeout = 5000');

        // Ambiente isolado: aplica o schema se o banco ainda não tiver tabelas.
        const temUsuarios = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'usuarios'").get();
        if (!temUsuarios) {
            db.exec(fs.readFileSync(SCHEMA_PATH, 'utf-8'));
            console.log('Schema inicial aplicado.');
        }

        // Bancos antigos podem não ter a coluna de troca de senha.
        const colunas = db.prepare('PRAGMA table_info(usuarios)').all();
        if (!colunas.some((c) => c.name === 'deve_trocar_senha')) {
            db.exec('ALTER TABLE usuarios ADD COLUMN deve_trocar_senha INTEGER NOT NULL DEFAULT 0');
        }

        // Garante os perfis canônicos (os ids 1 e 2 são usados pelo RBAC).
        db.exec("INSERT OR IGNORE INTO perfis (id, nome_perfil) VALUES (1, 'Colaborador'), (2, 'Gestor')");

        // Idempotência: se já existe, encerra sem tocar na senha.
        const existente = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(email);
        if (existente) {
            console.log(`Usuário ${email} já existe (id ${existente.id}). Nada foi alterado.`);
            return 0;
        }

        // Resolve o setor por id (validando) ou por nome (cria se ausente).
        let setor;
        if (setorId) {
            setor = db.prepare('SELECT id, nome_setor FROM setores WHERE id = ?').get(Number(setorId));
            if (!setor) return falhar(`setor id ${setorId} não encontrado.`);
        } else {
            setor = db.prepare('SELECT id, nome_setor FROM setores WHERE nome_setor = ?').get(setorNome);
            if (!setor) {
                const info = db.prepare('INSERT INTO setores (nome_setor) VALUES (?)').run(setorNome);
                setor = { id: info.lastInsertRowid, nome_setor: setorNome };
                console.log(`Setor criado: ${setorNome} (id ${setor.id}).`);
            }
        }

        // Resolve o perfil administrativo no banco.
        const perfil = db.prepare('SELECT id, nome_perfil FROM perfis WHERE nome_perfil = ?').get(perfilNome);
        if (!perfil) {
            const disponiveis = db.prepare('SELECT nome_perfil FROM perfis').all().map((p) => p.nome_perfil).join(', ');
            return falhar(`perfil "${perfilNome}" não existe. Disponíveis: ${disponiveis}.`);
        }

        const senha_hash = bcrypt.hashSync(senha, 10);
        const info = db.prepare(`
            INSERT INTO usuarios (nome, email, senha_hash, perfil_id, setor_id, deve_trocar_senha)
            VALUES (?, ?, ?, ?, ?, 0)
        `).run(nome.trim(), email, senha_hash, perfil.id, setor.id);

        console.log(`Administrador criado: ${email} (id ${info.lastInsertRowid}, perfil ${perfil.nome_perfil}, setor ${setor.nome_setor}).`);
        return 0;
    } finally {
        db.close();
    }
}

main()
    .then((codigo) => { process.exitCode = codigo; })
    .catch((erro) => {
        console.error(`Erro: ${erro.message}`);
        process.exitCode = 1;
    });
