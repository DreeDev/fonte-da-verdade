// usuarioModel: queries da tabela usuarios (controllers nunca acessam o banco direto).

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
                u.deve_trocar_senha,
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
    criar({ nome, email, senha_hash, perfil_id, setor_id, deve_trocar_senha = 0 }) {
        const stmt = db.prepare(`
            INSERT INTO usuarios (nome, email, senha_hash, perfil_id, setor_id, deve_trocar_senha)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        const resultado = stmt.run(nome, email, senha_hash, perfil_id, setor_id, deve_trocar_senha);
        return { id: resultado.lastInsertRowid };
    },

    /**
     * Busca apenas o hash da senha de um usuário (uso interno na troca de senha).
     * Nunca deve ser exposto em respostas HTTP.
     * @param {number} id
     * @returns {object|undefined} - { senha_hash }
     */
    buscarSenhaHashPorId(id) {
        const stmt = db.prepare('SELECT senha_hash FROM usuarios WHERE id = ?');
        return stmt.get(id);
    },

    /**
     * Atualiza o hash da senha e limpa a exigência de troca.
     * @param {number} id
     * @param {string} senha_hash
     * @returns {number} - Linhas afetadas
     */
    atualizarSenha(id, senha_hash) {
        const stmt = db.prepare(`
            UPDATE usuarios
            SET senha_hash = ?, deve_trocar_senha = 0
            WHERE id = ?
        `);
        return stmt.run(senha_hash, id).changes;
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
