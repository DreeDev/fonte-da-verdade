// ============================================================
// js/gestor.js - Lógica do Painel do Gestor
//
// Responsabilidade:
//   - Verificar autenticação com perfil Gestor
//   - Gerenciar navegação entre seções (SPA simples)
//   - CRUD de comunicados (criar, editar, listar)
//   - Painel de dúvidas com filtros e resposta inline
//   - Gerenciamento da equipe (cadastro + tabela)
//   - Dashboard com estatísticas em tempo real
// ============================================================

// ---- Estado global ----
let todosSetores     = [];   // Cache de setores para os <select>
let todasDuvidas     = [];   // Cache de dúvidas para filtro client-side
let todosComunicados = [];   // Cache de comunicados

// ============================================================
// INICIALIZAÇÃO
// ============================================================
(async function init() {
    // Exige autenticação com perfil Gestor (2)
    const usuario = requireAuth(2);
    if (!usuario) return;

    // Preenche dados do usuário na interface
    document.getElementById('sidebar-nome').textContent   = usuario.nome;
    document.getElementById('sidebar-avatar').textContent = getIniciais(usuario.nome);
    document.getElementById('dashboard-nome').textContent = usuario.nome.split(' ')[0];

    try {
        // Carrega setores uma única vez (usado em múltiplos <select>)
        const resp = await API.gestor.listarSetores();
        todosSetores = resp.setores || [];
        popularSelects();

        // Carrega todos os dados em paralelo
        await Promise.all([
            carregarComunicados(),
            carregarDuvidas(),
            carregarEquipe(),
        ]);

        atualizarDashboard();
    } catch (erro) {
        console.error('Erro na inicialização:', erro);
    }
})();

// ============================================================
// NAVEGAÇÃO ENTRE SEÇÕES (SPA simples)
// ============================================================

const titulos = {
    dashboard:    'Painel Geral',
    comunicados:  'Comunicados',
    duvidas:      'Dúvidas do Setor',
    equipe:       'Minha Equipe',
};

function showSection(nome) {
    // Esconde todas as seções
    document.querySelectorAll('.gestor-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // Mostra a seção e nav item corretos
    document.getElementById(`section-${nome}`).classList.add('active');
    document.getElementById(`nav-${nome}`).classList.add('active');
    document.getElementById('topbar-title').textContent = titulos[nome] || '';

    // Fecha sidebar em mobile
    document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
    const sidebar  = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    sidebar.classList.toggle('open');
    backdrop.style.display = sidebar.classList.contains('open') ? 'block' : 'none';
}

// ============================================================
// COMUNICADOS - CRUD
// ============================================================

async function carregarComunicados() {
    const usuario = getUsuario();
    const lista   = document.getElementById('lista-comunicados');
    lista.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Carregando...</p></div>';

    try {
        const resp = await API.comunicados.listarPorSetor(usuario.setor_id);
        todosComunicados = resp.comunicados || [];
        renderizarComunicados();
    } catch (erro) {
        lista.innerHTML = `<div class="alert alert-error">Erro ao carregar comunicados: ${erro.message}</div>`;
    }
}

function renderizarComunicados() {
    const lista = document.getElementById('lista-comunicados');

    if (todosComunicados.length === 0) {
        lista.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <p>Nenhum comunicado publicado ainda.<br/>Crie o primeiro acima!</p>
            </div>`;
        return;
    }

    lista.innerHTML = '';
    todosComunicados.forEach(c => {
        const card = document.createElement('div');
        card.className = 'comunicado-gestor-card';
        card.innerHTML = `
            <div class="cg-header">
                <div class="cg-titulo">${escapeHtml(c.titulo)}</div>
                <div class="cg-actions">
                    <button class="btn btn-ghost btn-icon btn-sm" title="Editar" onclick="abrirModalEditar(${c.id})">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                </div>
            </div>
            <p style="font-size:0.82rem;color:var(--text-muted);line-height:1.55;">${escapeHtml(c.conteudo).substring(0, 180)}${c.conteudo.length > 180 ? '…' : ''}</p>
            <div class="cg-meta">
                <span class="cg-meta-item">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    ${formatarData(c.criado_em)}
                </span>
                <span class="cg-meta-item" style="color:var(--green);">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                    ${c.total_ciencias || 0} cientes
                </span>
                ${c.duvidas_pendentes > 0 ? `
                <span class="cg-meta-item" style="color:var(--yellow);">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    ${c.duvidas_pendentes} dúvida(s) pendente(s)
                </span>` : ''}
                <span class="cg-meta-item">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
                    ${escapeHtml(c.nome_setor || c.setor_nome || '')}
                </span>
            </div>`;
        lista.appendChild(card);
    });
}

async function salvarComunicado() {
    const titulo   = document.getElementById('input-titulo').value.trim();
    const conteudo = document.getElementById('input-conteudo').value.trim();
    const setor_id = document.getElementById('select-setor-comunicado').value;
    const btn      = document.getElementById('btn-salvar-comunicado');

    hideAlert('form-comunicado-error');
    hideAlert('form-comunicado-success');

    if (!titulo || !conteudo || !setor_id) {
        showAlert('form-comunicado-error', 'Preencha título, conteúdo e setor.');
        return;
    }

    btn.disabled = true;
    document.getElementById('btn-salvar-texto').textContent = 'Publicando...';

    try {
        await API.comunicados.criar(titulo, conteudo, parseInt(setor_id));
        showAlert('form-comunicado-success', '✅ Comunicado publicado com sucesso!', 'success');

        // Limpa o formulário
        document.getElementById('input-titulo').value   = '';
        document.getElementById('input-conteudo').value = '';

        // Recarrega a lista
        await carregarComunicados();
        atualizarDashboard();

    } catch (erro) {
        showAlert('form-comunicado-error', erro.message || 'Erro ao publicar comunicado.');
    } finally {
        btn.disabled = false;
        document.getElementById('btn-salvar-texto').textContent = 'Publicar Comunicado';
    }
}

// Modal de edição de comunicado
function abrirModalEditar(id) {
    const comunicado = todosComunicados.find(c => c.id === id);
    if (!comunicado) return;

    document.getElementById('edit-comunicado-id').value = id;
    document.getElementById('edit-titulo').value        = comunicado.titulo;
    document.getElementById('edit-conteudo').value      = comunicado.conteudo;

    // Popula o select de setores do modal
    const select = document.getElementById('edit-setor');
    select.innerHTML = todosSetores.map(s =>
        `<option value="${s.id}" ${s.id === comunicado.setor_id ? 'selected' : ''}>${s.nome_setor}</option>`
    ).join('');

    hideAlert('modal-editar-error');
    document.getElementById('modal-editar').classList.add('open');
}

function fecharModalEditar() {
    document.getElementById('modal-editar').classList.remove('open');
}

document.getElementById('modal-editar').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) fecharModalEditar();
});

async function confirmarEdicao() {
    const id       = parseInt(document.getElementById('edit-comunicado-id').value);
    const titulo   = document.getElementById('edit-titulo').value.trim();
    const conteudo = document.getElementById('edit-conteudo').value.trim();
    const setor_id = parseInt(document.getElementById('edit-setor').value);

    if (!titulo || !conteudo) {
        showAlert('modal-editar-error', 'Título e conteúdo são obrigatórios.');
        return;
    }

    try {
        await API.comunicados.editar(id, titulo, conteudo, setor_id);
        fecharModalEditar();
        await carregarComunicados();
        showAlert('form-comunicado-success', '✅ Comunicado atualizado com sucesso!', 'success');
    } catch (erro) {
        showAlert('modal-editar-error', erro.message || 'Erro ao editar comunicado.');
    }
}

function abrirFormComunicado() {
    document.getElementById('form-comunicado-wrapper').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => document.getElementById('input-titulo').focus(), 400);
}

function cancelarEdicao() {
    document.getElementById('input-titulo').value   = '';
    document.getElementById('input-conteudo').value = '';
    document.getElementById('btn-salvar-texto').textContent = 'Publicar Comunicado';
    document.getElementById('btn-cancelar-edicao').style.display = 'none';
}

// ============================================================
// DÚVIDAS - PAINEL + FILTROS + RESPOSTA
// ============================================================

async function carregarDuvidas() {
    const lista = document.getElementById('lista-duvidas');
    lista.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Carregando...</p></div>';

    try {
        const resp  = await API.gestor.listarDuvidas();
        todasDuvidas = resp.duvidas || [];

        // Atualiza badge de pendentes na sidebar
        const pendentes = todasDuvidas.filter(d => d.status === 'pendente').length;
        const badge = document.getElementById('badge-duvidas');
        badge.textContent    = pendentes;
        badge.style.display  = pendentes > 0 ? 'inline-block' : 'none';

        renderizarDuvidas(todasDuvidas);
    } catch (erro) {
        lista.innerHTML = `<div class="alert alert-error">Erro ao carregar dúvidas: ${erro.message}</div>`;
    }
}

function filtrarDuvidas(filtro, btnEl) {
    // Atualiza visual dos botões de filtro
    document.querySelectorAll('.filtro-duvida').forEach(b => b.classList.remove('active-filter'));
    btnEl.classList.add('active-filter');

    const filtradas = filtro === 'todas'
        ? todasDuvidas
        : todasDuvidas.filter(d => d.status === filtro);

    renderizarDuvidas(filtradas);
}

// Adiciona estilo para filtro ativo
const styleEl = document.createElement('style');
styleEl.textContent = `.active-filter { background: var(--indigo-glow) !important; color: var(--indigo) !important; border-color: rgba(99,102,241,0.3) !important; }`;
document.head.appendChild(styleEl);

function renderizarDuvidas(duvidas) {
    const lista = document.getElementById('lista-duvidas');

    if (duvidas.length === 0) {
        lista.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🎉</div>
                <p>Nenhuma dúvida aqui.</p>
            </div>`;
        return;
    }

    lista.innerHTML = '';
    duvidas.forEach(d => {
        const card = document.createElement('div');
        card.className = `duvida-card ${d.status}`;
        card.id = `duvida-${d.id}`;

        card.innerHTML = `
            <div class="duvida-card-header">
                <div>
                    <div class="duvida-card-comunicado">📋 ${escapeHtml(d.comunicado_titulo)}</div>
                    <div class="duvida-card-autor">
                        ${d.tipo_visibilidade === 'anonima'
                            ? '🕵️ Anônimo'
                            : `👤 ${escapeHtml(d.autor_nome)}`}
                        · ${formatarData(d.criado_em)}
                    </div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                    <span class="badge badge-${d.tipo_visibilidade}">${d.tipo_visibilidade}</span>
                    <span class="badge badge-${d.status}">${d.status}</span>
                </div>
            </div>
            <div class="duvida-card-texto">"${escapeHtml(d.texto)}"</div>
            ${d.status === 'respondida' && d.resposta_gestor
                ? `<div style="background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.2);border-radius:var(--radius-sm);padding:10px 14px;font-size:0.82rem;color:#86efac;">
                       <strong>✅ Sua resposta:</strong> ${escapeHtml(d.resposta_gestor)}
                   </div>`
                : `<div class="duvida-resposta-area" id="resposta-area-${d.id}">
                       <div class="input-wrapper">
                           <textarea
                               id="resposta-${d.id}"
                               placeholder="Digite sua resposta aqui. Se a dúvida for pública, ela aparecerá no feed do setor."
                           ></textarea>
                       </div>
                       <button class="btn btn-primary btn-sm" onclick="responderDuvida(${d.id})">
                           <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                               <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                           </svg>
                           Enviar Resposta
                       </button>
                   </div>`}`;

        lista.appendChild(card);
    });
}

async function responderDuvida(id) {
    const textarea = document.getElementById(`resposta-${id}`);
    const resposta = textarea?.value.trim();

    if (!resposta) {
        textarea?.focus();
        return;
    }

    const btn = document.querySelector(`#resposta-area-${id} button`);
    if (btn) {
        btn.disabled    = true;
        btn.textContent = 'Enviando...';
    }

    try {
        await API.gestor.responderDuvida(id, resposta);

        // Atualiza o card localmente sem re-carregar tudo
        const card = document.getElementById(`duvida-${id}`);
        const area = document.getElementById(`resposta-area-${id}`);

        area.outerHTML = `
            <div style="background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.2);border-radius:var(--radius-sm);padding:10px 14px;font-size:0.82rem;color:#86efac;">
                <strong>✅ Sua resposta:</strong> ${escapeHtml(resposta)}
            </div>`;

        card.className = 'duvida-card respondida';

        // Atualiza o badge e o cache
        const idx = todasDuvidas.findIndex(d => d.id === id);
        if (idx !== -1) {
            todasDuvidas[idx].status          = 'respondida';
            todasDuvidas[idx].resposta_gestor = resposta;
        }

        const pendentes = todasDuvidas.filter(d => d.status === 'pendente').length;
        const badge = document.getElementById('badge-duvidas');
        badge.textContent   = pendentes;
        badge.style.display = pendentes > 0 ? 'inline-block' : 'none';

        atualizarDashboard();
    } catch (erro) {
        btn.disabled    = false;
        btn.textContent = 'Enviar Resposta';
        alert(erro.message || 'Erro ao enviar resposta.');
    }
}

// ============================================================
// EQUIPE - CADASTRO + TABELA
// ============================================================

async function carregarEquipe() {
    const tbody = document.getElementById('tabela-colaboradores');

    try {
        const resp    = await API.gestor.listarUsuarios();
        const usuarios = resp.usuarios || [];

        document.getElementById('stat-colaboradores').textContent = usuarios.length;

        if (usuarios.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:24px;">Nenhum colaborador cadastrado.</td></tr>';
            return;
        }

        tbody.innerHTML = usuarios.map(u => `
            <tr>
                <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                        <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--indigo),var(--purple));display:flex;align-items:center;justify-content:center;font-size:0.65rem;font-weight:700;color:white;flex-shrink:0;">
                            ${getIniciais(u.nome)}
                        </div>
                        <span style="font-weight:500;color:var(--text-primary);">${escapeHtml(u.nome)}</span>
                    </div>
                </td>
                <td>${escapeHtml(u.email)}</td>
                <td>${escapeHtml(u.nome_setor)}</td>
                <td><span class="badge badge-${u.nome_perfil === 'Gestor' ? 'respondida' : 'publica'}">${u.nome_perfil}</span></td>
            </tr>`).join('');

    } catch (erro) {
        tbody.innerHTML = `<tr><td colspan="4" style="color:var(--red);padding:16px;">${erro.message}</td></tr>`;
    }
}

async function cadastrarColaborador() {
    const nome     = document.getElementById('input-colab-nome').value.trim();
    const email    = document.getElementById('input-colab-email').value.trim();
    const setor_id = document.getElementById('select-setor-colab').value;

    hideAlert('equipe-error');
    hideAlert('equipe-success');

    if (!nome || !email || !setor_id) {
        showAlert('equipe-error', 'Preencha todos os campos obrigatórios.');
        return;
    }

    try {
        await API.gestor.registrarUsuario(nome, email, parseInt(setor_id));
        showAlert('equipe-success', `✅ Colaborador "${nome}" cadastrado! Senha inicial: ${email}`, 'success');

        document.getElementById('input-colab-nome').value  = '';
        document.getElementById('input-colab-email').value = '';

        await carregarEquipe();
        atualizarDashboard();
    } catch (erro) {
        showAlert('equipe-error', erro.message || 'Erro ao cadastrar colaborador.');
    }
}

// ============================================================
// DASHBOARD - ESTATÍSTICAS
// ============================================================

function atualizarDashboard() {
    const pendentes = todasDuvidas.filter(d => d.status === 'pendente');

    document.getElementById('stat-comunicados').textContent = todosComunicados.length;
    document.getElementById('stat-pendentes').textContent   = pendentes.length;

    // Mostra as 3 dúvidas pendentes mais recentes no dashboard
    const container = document.getElementById('dashboard-duvidas-pendentes');

    if (pendentes.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding:24px;">
                <div class="empty-icon">🎉</div>
                <p>Sem dúvidas pendentes. Tudo em dia!</p>
            </div>`;
        return;
    }

    container.innerHTML = '';
    pendentes.slice(0, 3).forEach(d => {
        const item = document.createElement('div');
        item.className = 'duvida-card pendente';
        item.style.cursor = 'pointer';
        item.addEventListener('click', () => {
            showSection('duvidas');
            setTimeout(() => {
                const input = document.getElementById(`resposta-${d.id}`);
                if (input) {
                    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    input.focus();
                }
            }, 100);
        });
        item.innerHTML = `
            <div class="duvida-card-header">
                <div>
                    <div class="duvida-card-comunicado">📋 ${escapeHtml(d.comunicado_titulo)}</div>
                    <div class="duvida-card-autor">${d.tipo_visibilidade === 'anonima' ? '🕵️ Anônimo' : `👤 ${escapeHtml(d.autor_nome)}`}</div>
                </div>
                <span class="badge badge-pendente">pendente</span>
            </div>
            <div class="duvida-card-texto">"${escapeHtml(d.texto)}"</div>
            <div style="font-size:0.75rem;color:var(--indigo);font-weight:600;">Clique para responder →</div>`;
        container.appendChild(item);
    });

    if (pendentes.length > 3) {
        const btnVerTodas = document.createElement('button');
        btnVerTodas.className = 'btn btn-ghost btn-sm';
        btnVerTodas.style.cssText = 'align-self:flex-start;margin-top:4px;';
        btnVerTodas.textContent = `Ver todas as ${pendentes.length} dúvidas pendentes →`;
        btnVerTodas.addEventListener('click', () => showSection('duvidas'));
        container.appendChild(btnVerTodas);
    }
}

// ============================================================
// UTILITÁRIOS
// ============================================================

/** Popula todos os <select> de setor na página */
function popularSelects() {
    const optionsHtml = todosSetores.map(s =>
        `<option value="${s.id}">${s.nome_setor}</option>`
    ).join('');

    ['select-setor-comunicado', 'select-setor-colab'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = optionsHtml;
    });
}

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
