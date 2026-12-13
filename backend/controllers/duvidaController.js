// ============================================================
// controllers/duvidaController.js - Lógica de Dúvidas
//
// Rotas atendidas:
//   POST /api/duvidas              → Enviar dúvida (Colaborador)
//   PUT  /api/duvidas/:id          → Editar dúvida pendente (Colaborador, dono)
//   GET  /api/duvidas/comunicado/:comunicado_id → Listar dúvidas públicas
// ============================================================

const duvidaModel    = require('../models/duvidaModel');
const comunicadoModel = require('../models/comunicadoModel');

const duvidaController = {

    /**
     * POST /api/duvidas
     * Envia uma dúvida vinculada a um comunicado.
     * Disponível para colaboradores e gestores.
     */
    criar(req, res) {
        try {
            const { comunicado_id, texto, tipo_visibilidade } = req.body;
            const { id: usuario_id, setor_id } = req.usuario;

            // --- Validação de entrada ---
            if (!comunicado_id || !texto || !tipo_visibilidade) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Comunicado, texto e tipo de visibilidade são obrigatórios.',
                });
            }

            if (!['publica', 'anonima'].includes(tipo_visibilidade)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'O tipo de visibilidade deve ser "publica" ou "anonima".',
                });
            }

            if (texto.trim().length < 5) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'A dúvida deve ter pelo menos 5 caracteres.',
                });
            }

            // --- Verifica se o comunicado existe ---
            const comunicado = comunicadoModel.buscarPorId(parseInt(comunicado_id));
            if (!comunicado) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Comunicado não encontrado.',
                });
            }

            // --- Verifica se o comunicado pertence ao setor do usuário ---
            if (comunicado.setor_id !== setor_id) {
                return res.status(403).json({
                    sucesso: false,
                    mensagem: 'Você não tem permissão para comentar em comunicados de outro setor.',
                });
            }

            // --- Cria a dúvida ---
            const novaDuvida = duvidaModel.criar({
                comunicado_id:    parseInt(comunicado_id),
                usuario_id,
                texto:            texto.trim(),
                tipo_visibilidade,
            });

            return res.status(201).json({
                sucesso: true,
                mensagem: 'Dúvida enviada com sucesso! O gestor será notificado.',
                duvida: {
                    id:             novaDuvida.id,
                    comunicado_id:  parseInt(comunicado_id),
                    texto:          texto.trim(),
                    tipo_visibilidade,
                    status:         'pendente',
                },
            });

        } catch (erro) {
            console.error('[duvidaController.criar] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao enviar dúvida.',
            });
        }
    },

    /**
     * PUT /api/duvidas/:id
     * Edita o texto de uma dúvida.
     * Regras de negócio:
     *   1. Apenas o AUTOR pode editar.
     *   2. Só é possível editar se o status for "pendente" (não respondida).
     */
    editar(req, res) {
        try {
            const { id }   = req.params;
            const { texto } = req.body;
            const { id: usuario_id, setor_id } = req.usuario;

            // --- Validação de entrada ---
            if (!texto || texto.trim().length < 5) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'O texto da dúvida deve ter pelo menos 5 caracteres.',
                });
            }

            // --- Busca a dúvida para verificar autoria e status ---
            const duvida = duvidaModel.buscarPorId(parseInt(id));

            if (!duvida) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Dúvida não encontrada.',
                });
            }

            // --- Verifica se o usuário logado é o autor ---
            if (duvida.usuario_id !== usuario_id) {
                return res.status(403).json({
                    sucesso: false,
                    mensagem: 'Você não tem permissão para editar esta dúvida.',
                });
            }

            // --- Verifica se a dúvida ainda está pendente ---
            if (duvida.status !== 'pendente') {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Não é possível editar uma dúvida que já foi respondida.',
                });
            }

            // --- Executa a atualização ---
            // (A query SQL no model também verifica status='pendente' como segunda camada)
            const alteracoes = duvidaModel.atualizarTexto(parseInt(id), texto.trim());

            if (alteracoes === 0) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Não foi possível editar a dúvida.',
                });
            }

            return res.status(200).json({
                sucesso:  true,
                mensagem: 'Dúvida atualizada com sucesso!',
                duvida: {
                    id:    parseInt(id),
                    texto: texto.trim(),
                },
            });

        } catch (erro) {
            console.error('[duvidaController.editar] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao editar dúvida.',
            });
        }
    },

    /**
     * DELETE /api/duvidas/:id
     * Exclui uma dúvida do autor enquanto estiver pendente.
     */
    deletar(req, res) {
        try {
            const { id } = req.params;
            const usuario_id = req.usuario.id;

            const duvida = duvidaModel.buscarPorId(parseInt(id));

            if (!duvida) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Dúvida não encontrada.',
                });
            }

            if (duvida.usuario_id !== usuario_id) {
                return res.status(403).json({
                    sucesso: false,
                    mensagem: 'Você não tem permissão para excluir esta dúvida.',
                });
            }

            if (duvida.status !== 'pendente') {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Não é possível excluir uma dúvida que já foi respondida.',
                });
            }

            const alteracoes = duvidaModel.deletar(parseInt(id));

            if (alteracoes === 0) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Não foi possível excluir a dúvida.',
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Dúvida excluída com sucesso!',
            });
        } catch (erro) {
            console.error('[duvidaController.deletar] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao excluir dúvida.',
            });
        }
    },

    /**
     * GET /api/duvidas/comunicado/:comunicado_id
     * Lista as dúvidas públicas (e anônimas) de um comunicado específico.
     * Aplica anonimização automaticamente no model.
     */
    listarPorComunicado(req, res) {
        try {
            const { comunicado_id } = req.params;

            const duvidas = duvidaModel.listarPublicasPorComunicado(parseInt(comunicado_id));

            return res.status(200).json({
                sucesso: true,
                duvidas,
                total: duvidas.length,
            });

        } catch (erro) {
            console.error('[duvidaController.listarPorComunicado] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao buscar dúvidas.',
            });
        }
    },
};

module.exports = duvidaController;
