// authController: login (POST /login) e troca de senha (PUT /senha).

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const usuarioModel = require('../models/usuarioModel');
const { validarEmail, validarSenhaForte } = require('../utils/validacao');

const authController = {

    // POST /api/auth/login: autentica e retorna um JWT.
    async login(req, res) {
        try {
            const { email, senha } = req.body;

            // Validação de entrada
            if (!email || !senha) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'E-mail e senha são obrigatórios.',
                });
            }

            if (!validarEmail(email)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Informe um e-mail válido.',
                });
            }

            // Busca o usuário no banco pelo e-mail
            const usuario = usuarioModel.buscarPorEmail(email.toLowerCase().trim());

            // Mensagem genérica para não vazar se o email existe ou não
            if (!usuario) {
                return res.status(401).json({
                    sucesso: false,
                    mensagem: 'E-mail ou senha inválidos.',
                });
            }

            // Compara a senha enviada com o hash armazenado
            const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

            if (!senhaCorreta) {
                return res.status(401).json({
                    sucesso: false,
                    mensagem: 'E-mail ou senha inválidos.',
                });
            }

            // Monta o payload do JWT (dados que ficam dentro do token)
            // Não inclua informações sensíveis como senha_hash aqui!
            const payload = {
                id:         usuario.id,
                nome:       usuario.nome,
                email:      usuario.email,
                perfil_id:  usuario.perfil_id,
                nome_perfil: usuario.nome_perfil,
                setor_id:   usuario.setor_id,
                nome_setor: usuario.nome_setor,
            };

            // Gera o token JWT
            const token = jwt.sign(payload, process.env.JWT_SECRET, {
                expiresIn: process.env.JWT_EXPIRES_IN || '8h',
            });

            // Retorna o token e os dados do usuário para o front-end
            return res.status(200).json({
                sucesso: true,
                mensagem: `Bem-vindo(a), ${usuario.nome}!`,
                token,
                usuario: payload,
                // Sinaliza ao front que a senha temporária precisa ser trocada.
                deve_trocar_senha: !!usuario.deve_trocar_senha,
            });

        } catch (erro) {
            console.error('[authController.login] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro interno no servidor. Tente novamente.',
            });
        }
    },

    // PUT /api/auth/senha: troca a senha do usuário autenticado (requer token).
    async trocarSenha(req, res) {
        try {
            const { senha_atual, nova_senha } = req.body;
            const { id } = req.usuario;

            if (!senha_atual || !nova_senha) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Informe a senha atual e a nova senha.',
                });
            }

            const politica = validarSenhaForte(nova_senha);
            if (!politica.valida) {
                return res.status(400).json({ sucesso: false, mensagem: politica.mensagem });
            }

            if (senha_atual === nova_senha) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'A nova senha deve ser diferente da atual.',
                });
            }

            const registro = usuarioModel.buscarSenhaHashPorId(id);
            if (!registro) {
                return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
            }

            const senhaCorreta = await bcrypt.compare(senha_atual, registro.senha_hash);
            if (!senhaCorreta) {
                return res.status(401).json({ sucesso: false, mensagem: 'Senha atual incorreta.' });
            }

            const senha_hash = await bcrypt.hash(nova_senha, 10);
            usuarioModel.atualizarSenha(id, senha_hash);

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Senha atualizada com sucesso!',
            });

        } catch (erro) {
            console.error('[authController.trocarSenha] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao atualizar a senha. Tente novamente.',
            });
        }
    },
};

module.exports = authController;
