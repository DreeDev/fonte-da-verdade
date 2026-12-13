// ============================================================
// controllers/authController.js - Lógica de Autenticação
//
// Rota atendida:
//   POST /api/auth/login
//
// Fluxo:
//   1. Recebe { email, senha } no body
//   2. Busca o usuário pelo email no banco
//   3. Compara a senha com o hash bcrypt
//   4. Gera e retorna um JWT com os dados do usuário
// ============================================================

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const usuarioModel = require('../models/usuarioModel');

const authController = {

    /**
     * POST /api/auth/login
     * Autentica o usuário e retorna um token JWT.
     */
    async login(req, res) {
        try {
            const { email, senha } = req.body;

            // --- Validação de entrada ---
            if (!email || !senha) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'E-mail e senha são obrigatórios.',
                });
            }

            // --- Busca o usuário no banco pelo e-mail ---
            const usuario = usuarioModel.buscarPorEmail(email.toLowerCase().trim());

            // Mensagem genérica para não vazar se o email existe ou não
            if (!usuario) {
                return res.status(401).json({
                    sucesso: false,
                    mensagem: 'E-mail ou senha inválidos.',
                });
            }

            // --- Compara a senha enviada com o hash armazenado ---
            const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

            if (!senhaCorreta) {
                return res.status(401).json({
                    sucesso: false,
                    mensagem: 'E-mail ou senha inválidos.',
                });
            }

            // --- Monta o payload do JWT (dados que ficam dentro do token) ---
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

            // --- Gera o token JWT ---
            const token = jwt.sign(payload, process.env.JWT_SECRET, {
                expiresIn: process.env.JWT_EXPIRES_IN || '8h',
            });

            // --- Retorna o token e os dados do usuário para o front-end ---
            return res.status(200).json({
                sucesso: true,
                mensagem: `Bem-vindo(a), ${usuario.nome}!`,
                token,
                usuario: payload,
            });

        } catch (erro) {
            console.error('[authController.login] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro interno no servidor. Tente novamente.',
            });
        }
    },
};

module.exports = authController;
