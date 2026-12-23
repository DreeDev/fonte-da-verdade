// gestorController: cadastro de colaboradores, setores, painel e resposta de dúvidas.

const bcrypt       = require('bcryptjs');
const usuarioModel    = require('../models/usuarioModel');
const duvidaModel     = require('../models/duvidaModel');
const comunicadoModel = require('../models/comunicadoModel');
const { validarEmail, gerarSenhaTemporaria } = require('../utils/validacao');

const gestorController = {

    // POST /api/gestor/registrar-usuario: cadastra colaborador com senha temporária.
    async registrarUsuario(req, res) {
        try {
            const { nome, email, setor_id } = req.body;

            // Validação de entrada
            if (!nome || !email || !setor_id) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Nome, e-mail e setor são obrigatórios.',
                });
            }

            if (nome.trim().length < 3) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'O nome deve ter pelo menos 3 caracteres.',
                });
            }

            const emailNormalizado = email.toLowerCase().trim();

            // Valida o formato do e-mail
            if (!validarEmail(emailNormalizado)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Informe um e-mail válido.',
                });
            }

            // Setor explícito e existente
            const setorId = Number(setor_id);
            if (!Number.isInteger(setorId) || setorId <= 0) {
                return res.status(400).json({ sucesso: false, mensagem: 'Setor inválido.' });
            }
            if (!usuarioModel.listarSetores().some((s) => s.id === setorId)) {
                return res.status(404).json({ sucesso: false, mensagem: 'Setor não encontrado.' });
            }

            // Verifica se o e-mail já está cadastrado
            const usuarioExistente = usuarioModel.buscarPorEmail(emailNormalizado);
            if (usuarioExistente) {
                return res.status(409).json({
                    sucesso: false,
                    mensagem: 'Já existe um usuário cadastrado com este e-mail.',
                });
            }

            // Gera uma senha temporária forte e o hash bcrypt
            // A senha em texto puro é devolvida UMA única vez na resposta.
            const senhaTemporaria = gerarSenhaTemporaria();
            const senha_hash      = await bcrypt.hash(senhaTemporaria, 10);

            // Cria o usuário com perfil de Colaborador (perfil_id = 1)
            const novoUsuario = usuarioModel.criar({
                nome:      nome.trim(),
                email:     emailNormalizado,
                senha_hash,
                perfil_id: 1, // 1 = Colaborador
                setor_id:  setorId,
                deve_trocar_senha: 1, // Troca obrigatória no primeiro acesso
            });

            return res.status(201).json({
                sucesso: true,
                mensagem: `Colaborador "${nome}" cadastrado! A senha temporária deve ser trocada no primeiro acesso.`,
                senha_temporaria: senhaTemporaria,
                usuario: {
                    id:    novoUsuario.id,
                    nome:  nome.trim(),
                    email: emailNormalizado,
                    perfil: 'Colaborador',
                    setor_id: setorId,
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
