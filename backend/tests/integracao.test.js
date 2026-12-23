// Testes de integração do provisionamento e do cadastro interno de usuários.
// Usa um banco temporário isolado, sem tocar no banco de desenvolvimento.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fdv-test-'));
const dbPath = path.join(tmpDir, 'app.db');

// Define o ambiente antes de carregar a aplicação.
process.env.DB_PATH = dbPath;
process.env.JWT_SECRET = 'segredo_apenas_para_testes_1234567890';
process.env.NODE_ENV = 'test';

const app = require('../server');

let servidor;
let baseUrl;

test.before(async () => {
    await new Promise((resolve) => { servidor = app.listen(0, resolve); });
    baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

test.after(async () => {
    if (servidor) await new Promise((resolve) => servidor.close(resolve));
    // Fecha a conexão SQLite antes de apagar o diretório (Windows mantém o arquivo travado).
    try { require('../config/db').close(); } catch { /* já fechado */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function login(email, senha) {
    const resp = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha }),
    });
    const corpo = await resp.json();
    assert.ok(corpo.token, `login de ${email} deveria retornar token`);
    return corpo.token;
}

async function criarUsuario(token, payload) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch(`${baseUrl}/api/gestor/registrar-usuario`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    });
    return { status: resp.status, corpo: await resp.json() };
}

test('401 ao criar usuário sem token', async () => {
    const { status } = await criarUsuario(null, { nome: 'Sem Token', email: 'sem@token.com', setor_id: 1 });
    assert.equal(status, 401);
});

test('403 ao criar usuário com perfil colaborador', async () => {
    const token = await login('colaborador@empresa.com', 'senha123');
    const { status } = await criarUsuario(token, { nome: 'Sem Permissao', email: 'sem@permissao.com', setor_id: 1 });
    assert.equal(status, 403);
});

test('admin cadastra usuário e recebe metadados sanitizados', async () => {
    const token = await login('gestor@empresa.com', 'gestor123');
    const setoresResp = await fetch(`${baseUrl}/api/gestor/setores`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const { setores } = await setoresResp.json();
    const setorId = setores[0].id;

    const { status, corpo } = await criarUsuario(token, {
        nome: 'Novo Colaborador',
        email: 'novo@empresa.com',
        setor_id: setorId,
    });

    assert.equal(status, 201);
    assert.equal(corpo.usuario.email, 'novo@empresa.com');
    assert.equal(corpo.usuario.setor_id, setorId);
    assert.equal(corpo.usuario.perfil, 'Colaborador');
    assert.ok(!('senha_hash' in corpo.usuario));
});

test('seed duplicado não sobrescreve a senha', () => {
    const seedDb = path.join(tmpDir, 'seed.db');
    const env = { ...process.env, DB_PATH: seedDb };
    const cwd = path.resolve(__dirname, '..');

    const rodarSeed = (senha) => execFileSync(process.execPath, [
        'scripts/seed_admin.js',
        '--db', seedDb,
        '--nome', 'Admin Seed',
        '--email', 'seed@empresa.com',
        '--senha', senha,
        '--setor-nome', 'TI',
    ], { cwd, env, stdio: 'ignore' });

    const lerHash = () => {
        const db = new DatabaseSync(seedDb);
        const linha = db.prepare('SELECT senha_hash FROM usuarios WHERE email = ?').get('seed@empresa.com');
        db.close();
        return linha.senha_hash;
    };

    rodarSeed('SenhaForte1!');
    const hashAntes = lerHash();

    // Segunda execução com OUTRA senha: se sobrescrevesse, o hash mudaria.
    rodarSeed('OutraSenha2@');
    const hashDepois = lerHash();

    assert.equal(hashDepois, hashAntes);
});
