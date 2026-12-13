// ============================================================
// controllers/comunicadoController.js - Lógica de Comunicados
//
// Rotas atendidas:
//   POST /api/comunicados              → Criar comunicado (Gestor)
//   PUT  /api/comunicados/:id          → Editar comunicado (Gestor, dono)
//   GET  /api/comunicados/setor/:setor_id → Listar por setor (todos)
//   POST /api/comunicados/:id/ciente   → Marcar "Estou Ciente" (Colaborador)
// ============================================================

const comunicadoModel = require('../models/comunicadoModel');
const cienciaModel    = require('../models/cienciaModel');

const comunicadoController = {

    /**
     * POST /api/comunicados
     * Cria um novo comunicado. Exclusivo para Gestores.
     */
    criar(req, res) {
        try {
            const { titulo, conteudo, setor_id } = req.body;
            const autor_id = req.usuario.id; // ID do gestor logado, vem do token JWT

            // --- Validação de entrada ---
            if (!titulo || !conteudo || !setor_id) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Título, conteúdo e setor são obrigatórios.',
                });
            }

            if (titulo.trim().length < 3) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'O título deve ter pelo menos 3 caracteres.',
                });
            }

            // --- Cria o comunicado ---
            const novoComunicado = comunicadoModel.criar({
                titulo:   titulo.trim(),
                conteudo: conteudo.trim(),
                autor_id,
                setor_id: parseInt(setor_id),
            });

            // Busca o comunicado recém-criado para retornar com dados completos
            const comunicadoCriado = comunicadoModel.buscarPorId(novoComunicado.id);

            return res.status(201).json({
                sucesso:    true,
                mensagem:   'Comunicado publicado com sucesso!',
                comunicado: comunicadoCriado,
            });

        } catch (erro) {
            console.error('[comunicadoController.criar] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao criar comunicado.',
            });
        }
    },

    /**
     * PUT /api/comunicados/:id
     * Edita um comunicado existente.
     * Regra de negócio: apenas o AUTOR original pode editar.
     */
    editar(req, res) {
        try {
            const { id }                  = req.params;
            const { titulo, conteudo, setor_id } = req.body;
            const { id: usuario_id }      = req.usuario;

            // --- Validação de entrada ---
            if (!titulo || !conteudo || !setor_id) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Título, conteúdo e setor são obrigatórios.',
                });
            }

            // --- Verifica se o comunicado existe ---
            const comunicadoExistente = comunicadoModel.buscarPorId(parseInt(id));
            if (!comunicadoExistente) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Comunicado não encontrado.',
                });
            }

            // --- Verifica se o usuário logado é o autor do comunicado ---
            if (comunicadoExistente.autor_id !== usuario_id) {
                return res.status(403).json({
                    sucesso: false,
                    mensagem: 'Você não tem permissão para editar este comunicado. Apenas o autor pode editá-lo.',
                });
            }

            // --- Executa a atualização ---
            comunicadoModel.atualizar(parseInt(id), {
                titulo:   titulo.trim(),
                conteudo: conteudo.trim(),
                setor_id: parseInt(setor_id),
            });

            // Busca o comunicado atualizado para retornar
            const comunicadoAtualizado = comunicadoModel.buscarPorId(parseInt(id));

            return res.status(200).json({
                sucesso:    true,
                mensagem:   'Comunicado atualizado com sucesso!',
                comunicado: comunicadoAtualizado,
            });

        } catch (erro) {
            console.error('[comunicadoController.editar] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao editar comunicado.',
            });
        }
    },

    /**
     * GET /api/comunicados/setor/:setor_id
     * Lista os comunicados de um setor.
     *
     * - Colaboradores: veem apenas comunicados que NÃO marcaram como cientes.
     * - Gestores: veem todos os comunicados com estatísticas.
     *
     * O perfil é detectado automaticamente pelo token JWT.
     */
    listarPorSetor(req, res) {
        try {
            const { setor_id }          = req.params;
            const { id, perfil_id }     = req.usuario;

            const PERFIL_GESTOR = 2;
            let comunicados;

            if (perfil_id === PERFIL_GESTOR) {
                // Gestor vê tudo com estatísticas
                comunicados = comunicadoModel.listarPorSetorParaGestor(parseInt(setor_id));
            } else {
                // Colaborador vê apenas os que ainda não confirmou ciência
                comunicados = comunicadoModel.listarPorSetorParaColaborador(
                    parseInt(setor_id),
                    id
                );
            }

            return res.status(200).json({
                sucesso: true,
                comunicados,
                total: comunicados.length,
            });

        } catch (erro) {
            console.error('[comunicadoController.listarPorSetor] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao buscar comunicados.',
            });
        }
    },

    /**
     * POST /api/comunicados/:id/ciente
     * Registra que o colaborador logado está ciente do comunicado.
     * Após isso, o comunicado some do feed dele.
     */
    marcarCiente(req, res) {
        try {
            const { id }         = req.params;
            const { id: usuario_id } = req.usuario;

            // Verifica se o comunicado existe
            const comunicado = comunicadoModel.buscarPorId(parseInt(id));
            if (!comunicado) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Comunicado não encontrado.',
                });
            }

            // Registra a ciência (INSERT OR IGNORE previne duplicatas no banco)
            const registrado = cienciaModel.registrar(usuario_id, parseInt(id));

            return res.status(200).json({
                sucesso: true,
                mensagem: registrado
                    ? 'Ciência registrada! O comunicado foi removido do seu feed.'
                    : 'Você já havia confirmado ciência neste comunicado.',
            });

        } catch (erro) {
            console.error('[comunicadoController.marcarCiente] Erro:', erro);
            return res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao registrar ciência.',
            });
        }
    },
};

module.exports = comunicadoController;
