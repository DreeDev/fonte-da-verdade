// ============================================================
// middlewares/autorizar.js - Middleware de Autorização por Perfil
//
// Responsabilidade: Verificar se o usuário autenticado possui
// o perfil de Gestor (perfil_id === 2).
//
// IMPORTANTE: Este middleware deve ser usado SEMPRE APÓS o
// middleware `autenticar`, pois depende de `req.usuario`.
//
// Uso nas rotas: router.post('/rota', autenticar, autorizar, controller)
// ============================================================

// ID do perfil Gestor conforme definido na tabela `perfis` do banco
const PERFIL_GESTOR_ID = 2;

/**
 * Middleware que bloqueia o acesso caso o usuário autenticado
 * não seja um Gestor (perfil_id !== 2).
 * Retorna 403 Forbidden para colaboradores tentando acessar
 * rotas exclusivas de gestores.
 */
function autorizar(req, res, next) {
    // req.usuario foi injetado pelo middleware autenticar.js
    if (!req.usuario || req.usuario.perfil_id !== PERFIL_GESTOR_ID) {
        return res.status(403).json({
            sucesso: false,
            mensagem: 'Acesso proibido. Esta ação é exclusiva para Gestores.',
        });
    }

    // Usuário é gestor, pode continuar
    next();
}

module.exports = autorizar;
