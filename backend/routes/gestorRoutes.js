// ============================================================
// routes/gestorRoutes.js - Rotas Exclusivas do Gestor
//
// Prefixo: /api/gestor
// Todas as rotas aqui requerem:
//   1. autenticar → token JWT válido
//   2. autorizar  → perfil_id === 2 (Gestor)
// ============================================================

const express           = require('express');
const router            = express.Router();
const gestorController  = require('../controllers/gestorController');
const autenticar        = require('../middlewares/autenticar');
const autorizar         = require('../middlewares/autorizar');

// Aplica autenticação + autorização em TODAS as rotas deste arquivo
router.use(autenticar, autorizar);

// POST /api/gestor/registrar-usuario
// Body: { nome, email, setor_id }
// Cadastra um novo colaborador. Senha inicial = e-mail do colaborador.
router.post('/registrar-usuario', gestorController.registrarUsuario);

// GET /api/gestor/usuarios
// Retorna a lista de colaboradores do setor do gestor logado.
router.get('/usuarios', gestorController.listarUsuariosDoSetor);

// GET /api/gestor/setores
// Retorna todos os setores disponíveis (para preencher <select> no formulário).
router.get('/setores', gestorController.listarSetores);

// GET /api/gestor/duvidas
// Painel de notificações: todas as dúvidas dos comunicados do gestor.
// Dúvidas pendentes aparecem primeiro.
router.get('/duvidas', gestorController.listarDuvidasDoGestor);

// POST /api/gestor/duvidas/:id/responder
// Body: { resposta: string }
// Responde uma dúvida específica e muda status para "respondida".
router.post('/duvidas/:id/responder', gestorController.responderDuvida);

module.exports = router;
