// ============================================================
// js/colaborador.js - Lógica do Feed do Colaborador
//
// Responsabilidade:
//   - Verificar autenticação e redirecionar se necessário
//   - Carregar e renderizar os comunicados do setor
//   - Gerenciar o botão "Estou Ciente" (remove do feed)
//   - Gerenciar o modal "Tenho uma Dúvida" (envio/edição)
//   - Exibir dúvidas públicas dentro de cada comunicado
// ============================================================

// ---- Estado global da página ----
let comunicadoAtivo = null; // Comunicado vinculado ao modal de dúvida aberto
let duvidaEnviadaId = null; // ID da dúvida recém-enviada (para edição)
const duvidasMap = {};    // Cache das dúvidas por ID para edição segura

// ============================================================
// INICIALIZAÇÃO
// ============================================================
(function init() {
    // Exige autenticação com perfil Colaborador (1)
    const usuario = requireAuth(1);
    if (!usuario) return;

    // Preenche o header com dados do usuário
    document.getElementById('header-nome').textContent  = usuario.nome;
    document.getElementById('header-setor').textContent = usuario.nome_setor;
    document.getElementById('colab-avatar').textContent  = getIniciais(usuario.nome);

    // Carrega o feed
    carregarFeed(usuario.setor_id);

    // Configura os eventos do modal de dúvida
    configurarModalDuvida();
})();

// ============================================================
// FEED DE COMUNICADOS
// ============================================================

async function carregarFeed(setor_id) {
    const feedList    = document.getElementById('feed-list');
    const feedLoading = document.getElementById('feed-loading');
    const feedEmpty   = document.getElementById('feed-empty');
    const feedSummary = document.getElementById('feed-summary');
    const feedCount   = document.getElementById('feed-count');

    feedLoading.style.display = 'flex';
    feedEmpty.style.display   = 'none';
    feedList.innerHTML        = '';

    try {
        const resp = await API.comunicados.listarPorSetor(setor_id);
        const comunicados = resp.comunicados || [];

        feedLoading.style.display = 'none';

        if (comunicados.length === 0) {
            feedEmpty.style.display = 'flex';
            return;
        }

        // Mostra barra de resumo
        feedSummary.style.display = 'flex';
        feedCount.textContent     = comunicados.length;

        // Carrega dúvidas públicas de cada comunicado e renderiza
        for (const comunicado of comunicados) {
            let duvidas = [];
            try {
                const dResp = await API.duvidas.listarPorComunicado(comunicado.id);
                duvidas = dResp.duvidas || [];
            } catch (_) { /* sem dúvidas ainda */ }

            const card = criarCardComunicado(comunicado, duvidas);
            feedList.appendChild(card);
        }

    } catch (erro) {
        feedLoading.style.display = 'none';
        feedList.innerHTML = `
            <div class="alert alert-error">
                ⚠️ Não foi possível carregar o feed. Verifique se o servidor está rodando.
            </div>`;
    }
}

/**
 * Cria e retorna o elemento DOM de um card de comunicado.
 * @param {object} comunicado
 * @param {Array}  duvidas - dúvidas públicas já carregadas
 */
function criarCardComunicado(comunicado, duvidas = []) {
    const card = document.createElement('div');
    card.className  = 'comunicado-card';
    card.id         = `card-${comunicado.id}`;
    card.setAttribute('data-delay', Math.random() * 0.3);
    card.style.animationDelay = `${Math.random() * 0.2}s`;

    const usuarioLogado = getUsuario();
    const temDuvidaPendente = duvidas.some(
        d => d.status === 'pendente' && usuarioLogado && d.usuario_id === usuarioLogado.id
    );

    // Dúvidas públicas / respondidas para exibir no feed
    const duvidaHTML = duvidas.length > 0
        ? `<div class="duvidas-publicas">
            <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;">
              💬 Dúvidas do Setor
            </div>
            ${duvidas.map(d => {
                duvidasMap[d.id] = d;
                const podeGerenciar = usuarioLogado && d.usuario_id === usuarioLogado.id && d.status === 'pendente';
                return `
                <div class="duvida-publica">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                        <div class="duvida-pub-autor">${d.autor_nome}</div>
                        ${podeGerenciar ? `
                            <div style="display:flex;gap:6px;">
                                <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;font-size:0.72rem;" onclick="abrirEdicaoDuvida(${d.id})">Editar</button>
                                <button type="button" class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:0.72rem;" onclick="excluirDuvidaFeed(${d.id})">Excluir</button>
                            </div>
                        ` : ''}
                    </div>
                    <div class="duvida-pub-texto">${escapeHtml(d.texto)}</div>
                    ${d.resposta_gestor
                        ? `<div class="duvida-pub-resposta"><span>Gestor: </span>${escapeHtml(d.resposta_gestor)}</div>`
                        : ''}
                </div>`;
            }).join('')}
           </div>`
        : '';

    card.innerHTML = `
        <div class="comunicado-header">
            <div class="comunicado-avatar">${getIniciais(comunicado.autor_nome)}</div>
            <div class="comunicado-meta">
                <div class="comunicado-autor">${escapeHtml(comunicado.autor_nome)}</div>
                <div class="comunicado-data">${formatarData(comunicado.criado_em)}</div>
            </div>
        </div>
        <div class="comunicado-body">
            <div class="comunicado-titulo">${escapeHtml(comunicado.titulo)}</div>
            <div class="comunicado-conteudo">${escapeHtml(comunicado.conteudo)}</div>
        </div>
        ${duvidaHTML}
        <div class="comunicado-actions">
            <button
                class="btn ${temDuvidaPendente ? 'btn-ghost' : 'btn-green'}"
                id="btn-ciente-${comunicado.id}"
                ${temDuvidaPendente ? 'disabled title="Aguarde a resposta da sua dúvida antes de confirmar ciência"' : `onclick="marcarCiente(${comunicado.id})"`}
            >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
                ${temDuvidaPendente ? 'Aguardando resposta' : 'Estou Ciente'}
            </button>
            <button
                class="btn btn-yellow"
                onclick="abrirModalDuvida(${comunicado.id}, '${escapeAttr(comunicado.titulo)}')"
            >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                Tenho uma Dúvida
            </button>
        </div>`;

    return card;
}

// ============================================================
// AÇÃO: ESTOU CIENTE
// ============================================================

async function marcarCiente(comunicadoId) {
    const btn = document.getElementById(`btn-ciente-${comunicadoId}`);
    const card = document.getElementById(`card-${comunicadoId}`);

    btn.disabled      = true;
    btn.innerHTML     = `<svg class="spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg> Confirmando...`;

    try {
        await API.comunicados.marcarCiente(comunicadoId);

        // Anima a saída do card
        card.style.transition = 'all 0.4s ease';
        card.style.opacity    = '0';
        card.style.transform  = 'translateX(40px) scale(0.97)';

        setTimeout(() => {
            card.remove();
            atualizarContador();
        }, 420);

    } catch (erro) {
        btn.disabled  = false;
        btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Estou Ciente`;
        alert(erro.message || 'Erro ao confirmar ciência. Tente novamente.');
    }
}

/** Atualiza o contador de comunicados pendentes no header */
function atualizarContador() {
    const cards = document.querySelectorAll('.comunicado-card');
    const count = document.getElementById('feed-count');
    const feedEmpty   = document.getElementById('feed-empty');
    const feedSummary = document.getElementById('feed-summary');

    if (cards.length === 0) {
        feedSummary.style.display = 'none';
        feedEmpty.style.display   = 'flex';
    } else {
        count.textContent = cards.length;
    }
}

// ============================================================
// MODAL: TENHO UMA DÚVIDA
// ============================================================

function configurarModalDuvida() {
    // Fechar modal
    document.getElementById('modal-close-duvida').addEventListener('click', fecharModalDuvida);
    document.getElementById('modal-duvida').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) fecharModalDuvida();
    });

    // Contador de caracteres
    const textarea = document.getElementById('modal-texto-duvida');
    const counter  = document.getElementById('char-counter');
    textarea.addEventListener('input', () => {
        counter.textContent = `${textarea.value.length}/500`;
        counter.style.color = textarea.value.length > 450 ? 'var(--yellow)' : 'var(--text-muted)';
    });

    // Botão de enviar
    // O handler de clique é gerenciado via btn.onclick em abrirModalDuvida() e enviarDuvida()
}

function abrirModalDuvida(comunicadoId, comunicadoTitulo) {
    comunicadoAtivo = comunicadoId;
    duvidaEnviadaId = null;

    // Preenche referência do comunicado no modal
    document.getElementById('modal-comunicado-ref').textContent = `📋 ${comunicadoTitulo}`;

    // Limpa o form
    document.getElementById('modal-texto-duvida').value = '';
    document.getElementById('char-counter').textContent  = '0/500';
    document.getElementById('vis-publica').checked       = true;
    hideAlert('modal-error');

    // Reseta o botão para "Enviar"
    const btn = document.getElementById('btn-enviar-duvida');
    btn.textContent = 'Enviar Dúvida';
    btn.disabled = false;
    btn.onclick = enviarDuvida;

    const btnExcluir = document.getElementById('btn-excluir-duvida');
    if (btnExcluir) {
        btnExcluir.style.display = 'none';
        btnExcluir.disabled = false;
        btnExcluir.onclick = excluirDuvida;
    }

    document.getElementById('modal-duvida').classList.add('open');
    setTimeout(() => document.getElementById('modal-texto-duvida').focus(), 200);
}

function fecharModalDuvida() {
    document.getElementById('modal-duvida').classList.remove('open');
    comunicadoAtivo = null;
}

async function enviarDuvida() {
    const texto           = document.getElementById('modal-texto-duvida').value.trim();
    const visibilidade    = document.querySelector('input[name="visibilidade"]:checked')?.value || 'publica';
    const btn             = document.getElementById('btn-enviar-duvida');

    if (!texto || texto.length < 5) {
        showAlert('modal-error', 'A dúvida deve ter pelo menos 5 caracteres.');
        return;
    }

    hideAlert('modal-error');
    btn.disabled    = true;
    btn.textContent = 'Enviando...';

    try {
        const resp = await API.duvidas.criar(comunicadoAtivo, texto, visibilidade);
        duvidaEnviadaId = resp.duvida?.id;

        // Mostra opção de editar ou excluir enquanto a dúvida está pendente
        btn.disabled = false;
        btn.innerHTML = `✅ Enviado! <small style="font-weight:400;"> Clique para editar</small>`;
        btn.onclick = editarDuvida;

        const btnExcluir = document.getElementById('btn-excluir-duvida');
        if (btnExcluir) btnExcluir.style.display = 'inline-flex';

        carregarFeed();

        // Fecha após 2.5s
        setTimeout(fecharModalDuvida, 2500);

    } catch (erro) {
        showAlert('modal-error', erro.message || 'Erro ao enviar dúvida.');
        btn.disabled    = false;
        btn.textContent = 'Enviar Dúvida';
    }
}

async function editarDuvida() {
    if (!duvidaEnviadaId) return;

    const texto = document.getElementById('modal-texto-duvida').value.trim();
    const btn   = document.getElementById('btn-enviar-duvida');

    if (!texto || texto.length < 5) {
        showAlert('modal-error', 'A dúvida deve ter pelo menos 5 caracteres.');
        return;
    }

    hideAlert('modal-error');
    btn.disabled    = true;
    btn.textContent = 'Salvando...';

    try {
        await API.duvidas.editar(duvidaEnviadaId, texto);
        btn.textContent = '✅ Atualizado!';
        carregarFeed();
        setTimeout(fecharModalDuvida, 1000);
    } catch (erro) {
        showAlert('modal-error', erro.message || 'Erro ao editar dúvida.');
        btn.disabled    = false;
        btn.textContent = 'Salvar Alteração';
    }
}

async function excluirDuvida() {
    if (!duvidaEnviadaId) return;

    const btnExcluir = document.getElementById('btn-excluir-duvida');
    btnExcluir.disabled = true;
    btnExcluir.textContent = 'Excluindo...';

    try {
        await API.duvidas.deletar(duvidaEnviadaId);
        duvidaEnviadaId = null;
        fecharModalDuvida();
        carregarFeed();
    } catch (erro) {
        showAlert('modal-error', erro.message || 'Erro ao excluir dúvida.');
        btnExcluir.disabled = false;
        btnExcluir.textContent = 'Excluir Pergunta';
    }
}

function abrirEdicaoDuvida(id) {
    const duvida = duvidasMap[id];
    if (!duvida) return;

    duvidaEnviadaId = id;
    const tituloEl = document.getElementById('modal-comunicado-titulo');
    if (tituloEl) tituloEl.textContent = 'Editar sua dúvida';
    document.getElementById('modal-texto-duvida').value = duvida.texto;
    document.getElementById('char-counter').textContent = `${duvida.texto.length}/500`;
    hideAlert('modal-error');

    const btn = document.getElementById('btn-enviar-duvida');
    btn.textContent = 'Salvar Alteração';
    btn.disabled = false;
    btn.onclick = editarDuvida;

    const btnExcluir = document.getElementById('btn-excluir-duvida');
    if (btnExcluir) {
        btnExcluir.style.display = 'inline-flex';
        btnExcluir.disabled = false;
        btnExcluir.onclick = excluirDuvida;
    }

    document.getElementById('modal-duvida').classList.add('open');
    setTimeout(() => document.getElementById('modal-texto-duvida').focus(), 200);
}

async function excluirDuvidaFeed(id) {
    if (!confirm('Deseja realmente excluir esta pergunta?')) return;
    try {
        await API.duvidas.deletar(id);
        carregarFeed();
    } catch (erro) {
        alert(erro.message || 'Erro ao excluir dúvida.');
    }
}

// ============================================================
// UTILITÁRIOS
// ============================================================

/** Escapa caracteres HTML para evitar XSS */
function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Escapa para uso em atributos HTML */
function escapeAttr(str = '') {
    return String(str)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;')
        .replace(/\r?\n/g, '\\n');
}
