// ============================================================
// routes/comunicadoRoutes.js - Rotas de Comunicados
//
// Prefixo: /api/comunicados
// Todas as rotas requerem autenticação (token JWT).
// Criar e editar exigem perfil de Gestor (autorizar).
// ============================================================

const express                 = require('express');
const router                  = express.Router();
const comunicadoController    = require('../controllers/comunicadoController');
const autenticar              = require('../middlewares/autenticar');
const autorizar               = require('../middlewares/autorizar');

// POST /api/comunicados
// Body: { titulo, conteudo, setor_id }
// Cria um novo comunicado. Exclusivo para Gestores.
router.post('/', autenticar, autorizar, comunicadoController.criar);

// PUT /api/comunicados/:id
// Body: { titulo, conteudo, setor_id }
// Edita um comunicado existente. Apenas o autor pode editar.
router.put('/:id', autenticar, autorizar, comunicadoController.editar);

// GET /api/comunicados/setor/:setor_id
// Retorna os comunicados do setor.
// - Colaborador: apenas os não confirmados como cientes.
// - Gestor: todos, com estatísticas de ciência e dúvidas.
// ⚠️ Esta rota deve ser declarada ANTES de /:id para evitar conflito de parsing.
router.get('/setor/:setor_id', autenticar, comunicadoController.listarPorSetor);

// POST /api/comunicados/:id/ciente
// Marca que o colaborador logado está ciente do comunicado.
// Remove o post do feed do colaborador.
router.post('/:id/ciente', autenticar, comunicadoController.marcarCiente);

module.exports = router;
