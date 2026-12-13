// ============================================================
// server.js - Entry Point da Aplicação
//
// Projeto: Fonte da Verdade - MVP de Comunicados Corporativos
// Arquitetura: REST API (padrão MVC) com Node.js + Express
//
// Responsabilidade:
//   - Carrega as variáveis de ambiente do arquivo .env
//   - Inicializa o banco de dados (via config/db.js)
//   - Configura os middlewares globais (CORS, JSON parser)
//   - Registra todas as rotas com seus prefixos
//   - Inicia o servidor na porta configurada
// ============================================================

// Carrega as variáveis do arquivo .env PRIMEIRO, antes de tudo
require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const path    = require('path');

// ---- Inicializa o banco de dados ----
// A importação já executa a conexão e o schema.sql automaticamente
require('./config/db');

// ---- Importa as rotas ----
const authRoutes        = require('./routes/authRoutes');
const gestorRoutes      = require('./routes/gestorRoutes');
const comunicadoRoutes  = require('./routes/comunicadoRoutes');
const duvidaRoutes      = require('./routes/duvidaRoutes');

// ---- Cria a aplicação Express ----
const app = express();

// ============================================================
// MIDDLEWARES GLOBAIS
// Executados em toda requisição, na ordem declarada abaixo.
// ============================================================

// CORS: Permite que o front-end (em outra porta/domínio) acesse a API.
// Em produção, restrinja a origem para o domínio do seu front-end.
app.use(cors({
    origin: '*', // Em produção: substitua por 'https://seudominio.com'
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Segurança básica de cabeçalhos HTTP (Hardening)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// Rate limiter simples em memória para proteção contra força bruta no login
const tentativasLogin = new Map();
app.use('/api/auth/login', (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const agora = Date.now();
    const registro = tentativasLogin.get(ip) || { count: 0, resetAt: agora + 15 * 60 * 1000 };
    if (agora > registro.resetAt) {
        registro.count = 0;
        registro.resetAt = agora + 15 * 60 * 1000;
    }
    registro.count += 1;
    tentativasLogin.set(ip, registro);
    if (registro.count > 20) {
        return res.status(429).json({
            sucesso: false,
            mensagem: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
        });
    }
    next();
});

// JSON Parser: Permite ler req.body como objeto JavaScript
app.use(express.json());

// URL Encoded: Permite ler dados de formulários HTML tradicionais
app.use(express.urlencoded({ extended: true }));

// ============================================================
// ROTAS DA API
// ============================================================

// Rota raiz - Health check simples para confirmar que o servidor está no ar
app.get('/api', (req, res) => {
    res.json({
        sucesso: true,
        mensagem: '🟢 API Fonte da Verdade está online!',
        versao:  '1.0.0',
        rotas: {
            auth:        '/api/auth',
            gestor:      '/api/gestor',
            comunicados: '/api/comunicados',
            duvidas:     '/api/duvidas',
        },
    });
});

// Autenticação (login) - Rota pública
app.use('/api/auth', authRoutes);

// Rotas exclusivas do Gestor (cadastrar colaboradores, painel de dúvidas)
app.use('/api/gestor', gestorRoutes);

// Comunicados (criar, editar, listar, marcar ciente)
app.use('/api/comunicados', comunicadoRoutes);

// Dúvidas (enviar, editar, listar)
app.use('/api/duvidas', duvidaRoutes);

// ============================================================
// SERVIR FRONT-END ESTÁTICO (Dispensa Live Server)
// Expõe apenas index.html, /assets e /templates
// ============================================================
const rootDir = path.resolve(__dirname, '..');
app.use('/assets', express.static(path.join(rootDir, 'assets')));
app.use('/templates', express.static(path.join(rootDir, 'templates')));
app.get('/', (req, res) => res.sendFile(path.join(rootDir, 'index.html')));
app.get('/index.html', (req, res) => res.sendFile(path.join(rootDir, 'index.html')));

// ============================================================
// MIDDLEWARE DE ERRO GLOBAL
// Captura qualquer erro não tratado nos controllers e rotas.
// Evita que o servidor quebre e retorna uma resposta amigável.
// ============================================================
app.use((erro, req, res, next) => {
    console.error('❌ Erro não tratado:', erro.stack);
    res.status(500).json({
        sucesso:  false,
        mensagem: 'Ocorreu um erro inesperado no servidor.',
        detalhes: process.env.NODE_ENV !== 'production' ? erro.message : undefined,
    });
});

// ============================================================
// ROTA 404 - Para qualquer caminho não mapeado
// ============================================================
app.use((req, res) => {
    res.status(404).json({
        sucesso:  false,
        mensagem: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
    });
});

// ============================================================
// INICIA O SERVIDOR
// ============================================================
const PORTA = process.env.PORT || 3000;

app.listen(PORTA, () => {
    console.log('');
    console.log('╔════════════════════════════════════════╗');
    console.log('║   🚀  FONTE DA VERDADE - API Online    ║');
    console.log('╠════════════════════════════════════════╣');
    console.log(`║  Servidor rodando em:                  ║`);
    console.log(`║  http://localhost:${PORTA}                  ║`);
    console.log('╠════════════════════════════════════════╣');
    console.log('║  Rotas disponíveis:                    ║');
    console.log('║  POST /api/auth/login                  ║');
    console.log('║  POST /api/gestor/registrar-usuario    ║');
    console.log('║  GET  /api/gestor/duvidas              ║');
    console.log('║  POST /api/comunicados                 ║');
    console.log('║  PUT  /api/comunicados/:id             ║');
    console.log('║  GET  /api/comunicados/setor/:id       ║');
    console.log('║  POST /api/comunicados/:id/ciente      ║');
    console.log('║  POST /api/duvidas                     ║');
    console.log('║  PUT  /api/duvidas/:id                 ║');
    console.log('╚════════════════════════════════════════╝');
    console.log('');
});

module.exports = app;
