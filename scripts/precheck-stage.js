// Pré-check de staging: restringe a caminhos válidos e bloqueia segredos/ruído.
// Uso: node scripts/precheck-stage.js         (só relata, sai 1 se houver bloqueio)
//      node scripts/precheck-stage.js --stage (faz git add apenas dos válidos)

const { execFileSync, spawnSync } = require('child_process');

const deveStage = process.argv.includes('--stage');

const raiz = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

// "frontend/" aqui equivale a assets/, templates/ e index.html.
const caminhosValidos = ['backend/', 'assets/', 'templates/', 'docs/', 'scripts/'];
const arquivosRaizValidos = new Set([
    'README.md', 'CHANGELOG.md', 'LICENSE', 'index.html', '.gitignore', 'iniciar.bat.example',
]);

const regrasBloqueio = [
    { re: /(^|\/)node_modules\//, motivo: 'dependências instaladas' },
    { re: /(^|\/)\.env$/,        motivo: 'segredo de ambiente' },
    { re: /\.db(-wal|-shm)?$/,   motivo: 'banco SQLite local' },
    { re: /\.log$/,             motivo: 'log' },
    { re: /^package-lock\.json$/, motivo: 'lockfile órfão na raiz' },
];

function classificar(caminho) {
    for (const regra of regrasBloqueio) {
        if (regra.re.test(caminho)) return { ok: false, motivo: regra.motivo };
    }
    if (arquivosRaizValidos.has(caminho)) return { ok: true };
    if (caminhosValidos.some((prefixo) => caminho.startsWith(prefixo))) return { ok: true };
    return { ok: false, motivo: 'fora dos caminhos válidos' };
}

// Coleta tudo que mudaria no índice (modificados, novos e removidos).
const saida = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], {
    cwd: raiz, encoding: 'utf8',
});

const caminhos = [...new Set(saida
    .split(/\r?\n/)
    .filter(Boolean)
    .map((linha) => linha.slice(3).trim())
    .filter((p) => p && !p.endsWith('/'))
    .map((p) => (p.includes(' -> ') ? p.split(' -> ').pop() : p).replace(/^"|"$/g, ''))
    .map((p) => p.replace(/\\/g, '/')))];

const validos = [];
const bloqueados = [];
for (const caminho of caminhos) {
    const resultado = classificar(caminho);
    if (resultado.ok) validos.push(caminho);
    else bloqueados.push({ caminho, motivo: resultado.motivo });
}

console.log(`Caminhos válidos para staging (${validos.length}):`);
for (const caminho of validos) console.log(`  + ${caminho}`);

if (bloqueados.length) {
    console.log(`\nBloqueados (${bloqueados.length}):`);
    for (const { caminho, motivo } of bloqueados) console.log(`  - ${caminho} (${motivo})`);
} else {
    console.log('\nNenhum caminho bloqueado.');
}

if (!deveStage) {
    process.exitCode = bloqueados.length ? 1 : 0;
} else if (validos.length === 0) {
    console.log('Nada para adicionar.');
} else {
    const resultado = spawnSync('git', ['add', '--', ...validos], { cwd: raiz, stdio: 'inherit' });
    process.exitCode = resultado.status === 0 ? 0 : 1;
    if (resultado.status === 0) console.log('\nStaging aplicado apenas nos caminhos válidos.');
}
