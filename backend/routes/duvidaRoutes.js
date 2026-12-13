// ============================================================
// routes/duvidaRoutes.js - Rotas de Dúvidas
//
// Prefixo: /api/duvidas
// Todas as rotas requerem autenticação (token JWT).
// ============================================================

const express            = require('express');
const router             = express.Router();
const duvidaController   = require('../controllers/duvidaController');
const autenticar         = require('../middlewares/autenticar');

// POST /api/duvidas
// Body: { comunicado_id, texto, tipo_visibilidade: 'publica'|'anonima' }
// Envia uma nova dúvida vinculada a um comunicado.
router.post('/', autenticar, duvidaController.criar);

// PUT /api/duvidas/:id
// Body: { texto }
// Edita o texto de uma dúvida. Regras:
//   - Apenas o autor da dúvida pode editar.
//   - Só é possível enquanto o status for "pendente".
router.put('/:id', autenticar, duvidaController.editar);

// DELETE /api/duvidas/:id
// Exclui uma dúvida (apenas o autor, enquanto estiver "pendente").
router.delete('/:id', autenticar, duvidaController.deletar);

// GET /api/duvidas/comunicado/:comunicado_id
// Retorna todas as dúvidas públicas/anônimas de um comunicado.
// Anonimização já aplicada no model (nome oculto quando tipo='anonima').
router.get('/comunicado/:comunicado_id', autenticar, duvidaController.listarPorComunicado);

module.exports = router;
