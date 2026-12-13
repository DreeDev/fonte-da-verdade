// ============================================================
// models/usuarioModel.js - Camada de Dados: Usuários
//
// Responsabilidade: Todas as queries SQL relacionadas à tabela
// `usuarios`. Os controllers não tocam no banco diretamente -
// eles chamam funções deste model.
// ============================================================

const db = require('../config/db');

const usuarioModel = {

    /**
     * Busca um usuário pelo e-mail.
     * Usado no login para verificar credenciais.
     * @param {string} email
     * @returns {object|undefined} Usuário encontrado ou undefined
     */
    buscarPorEmail(email) {
        const stmt = db.prepare(`
            SELECT
                u.id,
                u.nome,
                u.email,
                u.senha_hash,
                u.perfil_id,
                u.setor_id,
                p.nome_perfil,
                s.nome_setor
            FROM usuarios u
            JOIN perfis  p ON u.perfil_id = p.id
            JOIN setores s ON u.setor_id  = s.id
            WHERE u.email = ?
        `);
        return stmt.get(email);
    },

    /**
     * Busca um usuário pelo ID.
     * Usado para verificar se um usuário existe antes de operações.
     * @param {number} id
     * @returns {object|undefined}
     */
    buscarPorId(id) {
        const stmt = db.prepare(`
            SELECT
                u.id,
                u.nome,
                u.email,
                u.perfil_id,
                u.setor_id,
                p.nome_perfil,
                s.nome_setor
            FROM usuarios u
            JOIN perfis  p ON u.perfil_id = p.id
            JOIN setores s ON u.setor_id  = s.id
            WHERE u.id = ?
        `);
        return stmt.get(id);
    },

    /**
     * Cria um novo usuário (colaborador) no banco.
     * Chamado apenas pelo Gestor via gestorController.
     * @param {object} dados - { nome, email, senha_hash, perfil_id, setor_id }
     * @returns {object} - { id: novoId }
     */
    criar({ nome, email, senha_hash, perfil_id, setor_id }) {
        const stmt = db.prepare(`
            INSERT INTO usuarios (nome, email, senha_hash, perfil_id, setor_id)
            VALUES (?, ?, ?, ?, ?)
        `);
        const resultado = stmt.run(nome, email, senha_hash, perfil_id, setor_id);
        return { id: resultado.lastInsertRowid };
    },

    /**
     * Lista todos os usuários de um setor específico.
     * Útil para o gestor gerenciar sua equipe.
     * @param {number} setor_id
     * @returns {Array}
     */
    listarPorSetor(setor_id) {
        const stmt = db.prepare(`
            SELECT
                u.id,
                u.nome,
                u.email,
                p.nome_perfil,
                s.nome_setor
            FROM usuarios u
            JOIN perfis  p ON u.perfil_id = p.id
            JOIN setores s ON u.setor_id  = s.id
            WHERE u.setor_id = ?
            ORDER BY u.nome ASC
        `);
        return stmt.all(setor_id);
    },

    /**
     * Lista todos os setores disponíveis.
     * Usado nos formulários de cadastro e criação de comunicados.
     * @returns {Array}
     */
    listarSetores() {
        const stmt = db.prepare('SELECT id, nome_setor FROM setores ORDER BY nome_setor ASC');
        return stmt.all();
    },
};

module.exports = usuarioModel;
