// autenticar: valida o JWT do header "Authorization: Bearer <token>"
// e injeta os dados do usuário em req.usuario. Retorna 401 se ausente ou inválido.

const jwt = require('jsonwebtoken');

function autenticar(req, res, next) {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            sucesso: false,
            mensagem: 'Acesso negado. Token não fornecido.',
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        const dadosDecodificados = jwt.verify(token, process.env.JWT_SECRET);
        req.usuario = dadosDecodificados;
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
