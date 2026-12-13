// ============================================================
// controllers/gestorController.js - Lógica do Gestor
//
// Rotas atendidas (todas protegidas por autenticar + autorizar):
//   POST /api/gestor/registrar-usuario  → Cadastra novo colaborador
//   GET  /api/gestor/usuarios           → Lista colaboradores do setor
//   GET  /api/gestor/setores            → Lista todos os setores
//   GET  /api/gestor/duvidas            → Painel de dúvidas do gestor
//   POST /api/gestor/duvidas/:id/responder → Responde uma dúvida
// ============================================================

const bcrypt       = require('bcryptjs');
const usuarioModel    = require('../models/usuarioModel');
const duvidaModel     = require('../models/duvidaModel');
const comunicadoModel = require('../models/comunicadoModel');

const gestorController = {

    /**
     * POST /api/gestor/registrar-usuario
     * Cadastra um novo colaborador. A senha inicial é o próprio e-mail.
     * Exclusivo para Gestores (middleware autorizar.js já garante isso).
     */
    async registrarUsuario(req, res) {
        try {
            const { nome, email, setor_id } = req.body;

            // --- Validação de entrada ---
            if (!nome || !email || !setor_id) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Nome, e-mail e setor são obrigatórios.',
                });
            }

            // Normaliza o e-mail para minúsculas
            const emailNormalizado = email.toLowerCase().trim();

            // --- Verifica se o e-mail já está cadastrado ---
            const usuarioExistente = usuarioModel.buscarPorEmail(emailNormalizado);
            if (usuarioExistente) {
                return res.status(409).json({
                    sucesso: false,
                    mensagem: 'Já existe um usuário cadastrado com este e-mail.',
                });
            }

            // --- Gera o hash da senha inicial (= e-mail do colaborador) ---
            // Salt 10 é o padrão recomendado para bcrypt (bom equilíbrio segurança/performance)
            const senhaInicial = emailNormalizado;
            const senha_hash   = await bcrypt.hash(senhaInicial, 10);

            // --- Cria o usuário com perfil de Colaborador (perfil_id = 1) ---
            const novoUsuario = usuarioModel.criar({
                nome:      nome.trim(),
                email:     emailNormalizado,
                senha_hash,
                perfil_id: 1, // 1 = Colaborador
                setor_id:  parseInt(setor_id),
            });

            return res.status(201).json({
                sucesso: true,
                mensagem: `Colaborador "${nome}" cadastrado com sucesso! A senha inicial é o e-mail dele.`,
                usuario: {
                    id:    novoUsuario.id,
                    nome:  nome.trim(),
                    email: emailNormalizado,
                    setor_id: parseInt(setor_id),
                },
            });

        } catch (erro) {
            console.error('[gestorController.registrarUsuario] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro interno ao cadastrar colaborador.',
            });
        }
    },

    /**
     * GET /api/gestor/usuarios
     * Lista todos os colaboradores do setor do gestor logado.
     */
    listarUsuariosDoSetor(req, res) {
        try {
            const { setor_id } = req.usuario;
            const usuarios = usuarioModel.listarPorSetor(setor_id);

            return res.status(200).json({
                sucesso:  true,
                usuarios,
            });
        } catch (erro) {
            console.error('[gestorController.listarUsuariosDoSetor] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao buscar colaboradores.',
            });
        }
    },

    /**
     * GET /api/gestor/setores
     * Retorna a lista de todos os setores disponíveis.
     * Usado para popular o <select> nos formulários.
     */
    listarSetores(req, res) {
        try {
            const setores = usuarioModel.listarSetores();
            return res.status(200).json({ sucesso: true, setores });
        } catch (erro) {
            console.error('[gestorController.listarSetores] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao buscar setores.',
            });
        }
    },

    /**
     * GET /api/gestor/duvidas
     * Painel de notificações: retorna todas as dúvidas dos comunicados
     * criados pelo gestor logado, priorizando as pendentes.
     */
    listarDuvidasDoGestor(req, res) {
        try {
            const { id: gestor_id } = req.usuario;
            const duvidas = duvidaModel.listarParaGestor(gestor_id);

            return res.status(200).json({ sucesso: true, duvidas });
        } catch (erro) {
            console.error('[gestorController.listarDuvidasDoGestor] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao buscar dúvidas.',
            });
        }
    },

    /**
     * POST /api/gestor/duvidas/:id/responder
     * Registra a resposta do gestor a uma dúvida específica.
     */
    responderDuvida(req, res) {
        try {
            const duvidaId = Number(req.params.id);
            const { resposta } = req.body;
            const { setor_id } = req.usuario;

            if (!Number.isInteger(duvidaId) || duvidaId <= 0) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'ID da dúvida inválido.',
                });
            }

            if (!resposta || resposta.trim() === '') {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'O texto da resposta não pode ser vazio.',
                });
            }

            // Verifica se a dúvida existe
            const duvida = duvidaModel.buscarPorId(duvidaId);
            if (!duvida) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Dúvida não encontrada.',
                });
            }

            // Verifica se o comunicado da dúvida pertence ao setor do gestor (proteção BOLA / OWASP API1)
            const comunicado = comunicadoModel.buscarPorId(duvida.comunicado_id);
            if (!comunicado || comunicado.setor_id !== setor_id) {
                return res.status(403).json({
                    sucesso: false,
                    mensagem: 'Você não tem permissão para responder dúvidas de outro setor.',
                });
            }

            // Evita sobrescrever dúvida já respondida
            if (duvida.status === 'respondida') {
                return res.status(409).json({
                    sucesso: false,
                    mensagem: 'Esta dúvida já foi respondida.',
                });
            }

            const alteracoes = duvidaModel.responder(duvidaId, resposta.trim());

            if (alteracoes === 0) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Não foi possível registrar a resposta.',
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Resposta enviada com sucesso!',
            });

        } catch (erro) {
            console.error('[gestorController.responderDuvida] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao responder dúvida.',
            });
        }
    },
};

module.exports = gestorController;
