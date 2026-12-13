// ============================================================
// middlewares/autenticar.js - Middleware de Autenticação JWT
//
// Responsabilidade: Verificar se a requisição possui um token
// JWT válido no header "Authorization: Bearer <token>".
//
// Se válido, injeta req.usuario = { id, nome, email, perfil_id, setor_id }
// e chama next() para continuar o fluxo.
// Se inválido ou ausente, retorna 401 Unauthorized.
// ============================================================

const jwt = require('jsonwebtoken');

/**
 * Middleware que valida o token JWT e injeta os dados do usuário
 * na propriedade `req.usuario` para uso nos controllers.
 */
function autenticar(req, res, next) {
    // 1. Pega o header de autorização da requisição
    const authHeader = req.headers['authorization'];

    // 2. O header deve existir e começar com "Bearer "
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            sucesso: false,
            mensagem: 'Acesso negado. Token não fornecido.',
        });
    }

    // 3. Extrai apenas o token (remove o prefixo "Bearer ")
    const token = authHeader.split(' ')[1];

    try {
        // 4. Verifica e decodifica o token usando o segredo do .env
        const dadosDecodificados = jwt.verify(token, process.env.JWT_SECRET);

        // 5. Injeta os dados do usuário na requisição para os próximos handlers
        req.usuario = dadosDecodificados;

        // 6. Passa para o próximo middleware ou controller
        next();
    } catch (erro) {
        // Token expirado, malformado ou assinatura inválida
        return res.status(401).json({
            sucesso: false,
            mensagem: 'Token inválido ou expirado. Faça login novamente.',
        });
    }
}

module.exports = autenticar;
