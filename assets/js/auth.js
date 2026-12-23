// auth.js: login, sessão no localStorage e redirecionamento por perfil.

// Chaves do localStorage
const TOKEN_KEY  = 'fdv_token';
const USUARIO_KEY = 'fdv_usuario';

/** Detecta se o acesso está sendo feito via dispositivo móvel ou modo mobile manual */
function isMobileDevice() {
    const manual = localStorage.getItem('fdv_modo_mobile');
    if (manual === '1') return true;
    if (manual === '0') return false;
    return window.innerWidth <= 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

// Funções de sessão (usadas em todas as páginas)

/** Salva a sessão após login bem-sucedido */
function salvarSessao(token, usuario) {
    localStorage.setItem(TOKEN_KEY,   token);
    localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario));
}

/** Retorna os dados do usuário logado ou null */
function getUsuario() {
    try {
        return JSON.parse(localStorage.getItem(USUARIO_KEY));
    } catch {
        return null;
    }
}

/** Limpa a sessão e volta para o login */
function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USUARIO_KEY);
    const isSubFolder = window.location.pathname.includes('/templates/');
    window.location.href = isSubFolder ? '../index.html' : 'index.html';
}

/**
 * Verifica se o usuário está logado. Se não, redireciona para login.
 * Chame essa função no início de qualquer página protegida.
 * @param {number|null} perfilEsperado - 1=Colaborador, 2=Gestor, null=qualquer
 */
function requireAuth(perfilEsperado = null) {
    const usuario = getUsuario();
    const token   = localStorage.getItem(TOKEN_KEY);
    const isSubFolder = window.location.pathname.includes('/templates/');
    
    const loginUrl = isSubFolder ? '../index.html' : 'index.html';
    const gestorUrl = isSubFolder
        ? (isMobileDevice() ? 'mobile-gestor.html' : 'gestor.html')
        : (isMobileDevice() ? 'templates/mobile-gestor.html' : 'templates/gestor.html');
    const colaboradorUrl = isSubFolder
        ? (isMobileDevice() ? 'mobile-colaborador.html' : 'colaborador.html')
        : (isMobileDevice() ? 'templates/mobile-colaborador.html' : 'templates/colaborador.html');

    if (!usuario || !token) {
        window.location.href = loginUrl;
        return null;
    }

    if (perfilEsperado !== null && usuario.perfil_id !== perfilEsperado) {
        // Redireciona para a tela correta se o perfil não bate
        if (usuario.perfil_id === 2) {
            window.location.href = gestorUrl;
        } else {
            window.location.href = colaboradorUrl;
        }
        return null;
    }

    return usuario;
}

/** Formata uma data ISO para "dd/mm/aaaa às hh:mm" */
function formatarData(dataStr) {
    if (!dataStr) return '';
    const d = new Date(dataStr);
    // Ajuste para fuso local (SQLite retorna localtime)
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Retorna as iniciais de um nome para o avatar */
function getIniciais(nome = '') {
    return nome.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
}

/** Mostra um alerta na tela */
function showAlert(elementId, mensagem, tipo = 'error') {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = `alert alert-${tipo}`;
    el.textContent = mensagem;
    el.style.display = 'flex';
    // Auto-esconde após 5s para alertas de sucesso
    if (tipo === 'success') setTimeout(() => { el.style.display = 'none'; }, 5000);
}

function hideAlert(elementId) {
    const el = document.getElementById(elementId);
    if (el) el.style.display = 'none';
}

/** Redireciona para a tela correta conforme o perfil */
function redirecionarAposLogin(usuario) {
    if (!usuario) return;
    if (usuario.perfil_id === 2) {
        window.location.href = isMobileDevice() ? 'templates/mobile-gestor.html' : 'templates/gestor.html';
    } else {
        window.location.href = isMobileDevice() ? 'templates/mobile-colaborador.html' : 'templates/colaborador.html';
    }
}

/** Exibe o formulário de troca de senha (primeiro acesso) e esconde o login */
function mostrarTrocaSenha() {
    const loginForm = document.getElementById('form-login');
    const trocaForm = document.getElementById('form-trocar-senha');
    if (!trocaForm) return;
    if (loginForm) loginForm.style.display = 'none';
    trocaForm.style.display = 'block';
    document.getElementById('input-senha-atual')?.focus();
}

// LÓGICA DO FORMULÁRIO DE LOGIN
// (Executada apenas na página index.html)
const formLogin = document.getElementById('form-login');

if (formLogin) {
    // Se já está logado, redireciona direto
    const usuarioLogado = getUsuario();
    if (usuarioLogado && localStorage.getItem(TOKEN_KEY)) {
        if (usuarioLogado.deve_trocar_senha) {
            mostrarTrocaSenha();
        } else {
            redirecionarAposLogin(usuarioLogado);
        }
    }

    // Toggle de visibilidade da senha
    const toggleSenha = document.getElementById('toggle-senha');
    const inputSenha  = document.getElementById('input-senha');
    if (toggleSenha && inputSenha) {
        toggleSenha.addEventListener('click', () => {
            const visible = inputSenha.type === 'text';
            inputSenha.type = visible ? 'password' : 'text';
        });
    }

    // Toggle de Modo Mobile na tela de login
    const btnMobile = document.getElementById('btn-modo-mobile');
    if (btnMobile) {
        const atualizarBtnMobile = () => {
            const ativo = isMobileDevice();
            btnMobile.textContent = ativo ? '📱 Mobile: ON' : '📱 Mobile: OFF';
            btnMobile.style.borderColor = ativo ? '#6366f1' : 'rgba(255,255,255,0.14)';
            btnMobile.style.background = ativo ? 'rgba(99,102,241,0.25)' : 'rgba(24,24,38,0.9)';
            btnMobile.style.color = ativo ? '#e0e7ff' : '#cbd5e1';
        };
        atualizarBtnMobile();
        btnMobile.addEventListener('click', () => {
            const novoEstado = !isMobileDevice();
            localStorage.setItem('fdv_modo_mobile', novoEstado ? '1' : '0');
            atualizarBtnMobile();
        });
    }

    // Submit do formulário de login
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideAlert('auth-error');

        const email = document.getElementById('input-email').value.trim();
        const senha = document.getElementById('input-senha').value;
        const btnLogin   = document.getElementById('btn-login');
        const btnText    = btnLogin.querySelector('.btn-text');
        const btnSpinner = btnLogin.querySelector('.btn-spinner');

        // Estado de loading
        btnLogin.disabled  = true;
        btnText.style.display    = 'none';
        btnSpinner.style.display = 'flex';

        try {
            const resposta = await API.auth.login(email, senha);

            // Persiste a sessão já sinalizando se há troca de senha pendente
            const usuarioSessao = { ...resposta.usuario, deve_trocar_senha: resposta.deve_trocar_senha ? 1 : 0 };
            salvarSessao(resposta.token, usuarioSessao);

            // Se a senha é temporária, exige a troca antes de entrar
            if (resposta.deve_trocar_senha) {
                mostrarTrocaSenha();
                return;
            }

            redirecionarAposLogin(usuarioSessao);

        } catch (erro) {
            showAlert('auth-error', erro.message || 'Erro ao fazer login. Tente novamente.');
            btnLogin.disabled        = false;
            btnText.style.display    = 'inline';
            btnSpinner.style.display = 'none';
        }
    });
}

// TROCA DE SENHA (primeiro acesso / senha temporária)
const formTrocarSenha = document.getElementById('form-trocar-senha');

if (formTrocarSenha) {
    formTrocarSenha.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideAlert('troca-error');

        const senhaAtual = document.getElementById('input-senha-atual').value;
        const novaSenha  = document.getElementById('input-nova-senha').value;
        const confirmar  = document.getElementById('input-confirmar-senha').value;

        if (novaSenha !== confirmar) {
            showAlert('troca-error', 'As senhas não coincidem.');
            return;
        }

        try {
            await API.auth.trocarSenha(senhaAtual, novaSenha);

            // Limpa a exigência local e segue para a tela do perfil
            const usuario = getUsuario();
            if (usuario) {
                usuario.deve_trocar_senha = 0;
                localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario));
            }
            redirecionarAposLogin(usuario);
        } catch (erro) {
            showAlert('troca-error', erro.message || 'Erro ao trocar a senha.');
        }
    });
}
