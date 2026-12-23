// Autoriza apenas perfis administrativos. Deve rodar após autenticar.
const PERFIS_ADMIN = new Set([2]); // 2 = Gestor, perfil administrativo atual

function autorizar(req, res, next) {
    if (!req.usuario || !PERFIS_ADMIN.has(req.usuario.perfil_id)) {
        return res.status(403).json({
            sucesso: false,
            mensagem: 'Acesso proibido. Ação exclusiva para administradores.',
        });
    }
    next();
}

module.exports = autorizar;
