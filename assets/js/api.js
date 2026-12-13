// ============================================================
// js/api.js - Camada de Comunicação com a API REST
//
// Responsabilidade: Todas as chamadas fetch() para o backend.
// Injeta automaticamente o token JWT em rotas protegidas.
// Centraliza o tratamento de erros de rede.
// ============================================================

const API_BASE = 'http://localhost:3000/api';

// ---- Helpers internos ----

/** Retorna o token JWT salvo no localStorage */
function getToken() {
    return localStorage.getItem('fdv_token');
}

/** Monta os headers padrão (com ou sem token) */
function headers(comAuth = true) {
    const h = { 'Content-Type': 'application/json' };
    if (comAuth) {
        const token = getToken();
        if (token) h['Authorization'] = `Bearer ${token}`;
    }
    return h;
}

/**
 * Wrapper central para fetch.
 * Lança erro automático se a resposta HTTP for >= 400.
 * @param {string} url
 * @param {object} options - opções do fetch
 * @returns {Promise<object>} corpo da resposta em JSON
 */
async function request(url, options = {}) {
    try {
        const response = await fetch(url, options);
        const data = await response.json();

        if (!response.ok) {
            // Usa a mensagem da API se disponível, senão usa HTTP status
            throw new Error(data.mensagem || `Erro ${response.status}`);
        }

        return data;
    } catch (erro) {
        // Relança para o controller tratar na UI
        throw erro;
    }
}

// ============================================================
// MÓDULO DE API - Funções exportadas globalmente
// ============================================================
const API = {

    // ---- Autenticação ----
    auth: {
        /**
         * Faz login e retorna { token, usuario }
         * @param {string} email
         * @param {string} senha
         */
        login(email, senha) {
            return request(`${API_BASE}/auth/login`, {
                method:  'POST',
                headers: headers(false),
                body:    JSON.stringify({ email, senha }),
            });
        },
    },

    // ---- Gestor ----
    gestor: {
        /** Cadastra um novo colaborador */
        registrarUsuario(nome, email, setor_id) {
            return request(`${API_BASE}/gestor/registrar-usuario`, {
                method:  'POST',
                headers: headers(),
                body:    JSON.stringify({ nome, email, setor_id }),
            });
        },

        /** Lista colaboradores do setor do gestor */
        listarUsuarios() {
            return request(`${API_BASE}/gestor/usuarios`, {
                headers: headers(),
            });
        },

        /** Lista todos os setores */
        listarSetores() {
            return request(`${API_BASE}/gestor/setores`, {
                headers: headers(),
            });
        },

        /** Painel de dúvidas do gestor */
        listarDuvidas() {
            return request(`${API_BASE}/gestor/duvidas`, {
                headers: headers(),
            });
        },

        /** Responde uma dúvida */
        responderDuvida(id, resposta) {
            return request(`${API_BASE}/gestor/duvidas/${id}/responder`, {
                method:  'POST',
                headers: headers(),
                body:    JSON.stringify({ resposta }),
            });
        },
    },

    // ---- Comunicados ----
    comunicados: {
        /** Cria um comunicado (Gestor) */
        criar(titulo, conteudo, setor_id) {
            return request(`${API_BASE}/comunicados`, {
                method:  'POST',
                headers: headers(),
                body:    JSON.stringify({ titulo, conteudo, setor_id }),
            });
        },

        /** Edita um comunicado (Gestor, apenas autor) */
        editar(id, titulo, conteudo, setor_id) {
            return request(`${API_BASE}/comunicados/${id}`, {
                method:  'PUT',
                headers: headers(),
                body:    JSON.stringify({ titulo, conteudo, setor_id }),
            });
        },

        /** Lista comunicados do setor */
        listarPorSetor(setor_id) {
            return request(`${API_BASE}/comunicados/setor/${setor_id}`, {
                headers: headers(),
            });
        },

        /** Marca "Estou Ciente" */
        marcarCiente(id) {
            return request(`${API_BASE}/comunicados/${id}/ciente`, {
                method:  'POST',
                headers: headers(),
            });
        },
    },

    // ---- Dúvidas ----
    duvidas: {
        /** Envia uma dúvida */
        criar(comunicado_id, texto, tipo_visibilidade) {
            return request(`${API_BASE}/duvidas`, {
                method:  'POST',
                headers: headers(),
                body:    JSON.stringify({ comunicado_id, texto, tipo_visibilidade }),
            });
        },

        /** Edita texto de uma dúvida pendente */
        editar(id, texto) {
            return request(`${API_BASE}/duvidas/${id}`, {
                method:  'PUT',
                headers: headers(),
                body:    JSON.stringify({ texto }),
            });
        },

        /** Exclui uma dúvida pendente */
        deletar(id) {
            return request(`${API_BASE}/duvidas/${id}`, {
                method:  'DELETE',
                headers: headers(),
            });
        },

        /** Lista dúvidas públicas de um comunicado */
        listarPorComunicado(comunicado_id) {
            return request(`${API_BASE}/duvidas/comunicado/${comunicado_id}`, {
                headers: headers(),
            });
        },
    },
};
