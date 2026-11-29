// Sessão do admin compartilhada entre login.html e admin.html.
window.Auth = (() => {
    'use strict';
    const KEY = 'maisSession';

    function get() {
        try {
            const s = JSON.parse(localStorage.getItem(KEY));
            return s && s.token ? s : null;
        } catch {
            return null;
        }
    }

    function set(session) {
        localStorage.setItem(KEY, JSON.stringify(session));
    }

    function clear() {
        localStorage.removeItem(KEY);
        localStorage.removeItem('userInfo'); // chave da versão antiga
    }

    function goToLogin(reason) {
        clear();
        const qs = reason ? `?motivo=${encodeURIComponent(reason)}` : '';
        window.location.replace(`login.html${qs}`);
    }

    /**
     * fetch autenticado. `body` pode ser objeto (vira JSON) ou FormData.
     * Lança Error com a mensagem do servidor; em 401 volta para o login.
     */
    async function api(path, { method = 'GET', body } = {}) {
        const session = get();
        const headers = {};
        if (session) headers.Authorization = `Bearer ${session.token}`;
        if (body && !(body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }

        let res;
        try {
            res = await fetch(path, { method, headers, body });
        } catch {
            throw new Error('Sem conexão com o servidor');
        }

        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && session) {
            goToLogin('expirou');
            throw new Error(data.message || 'Sessão expirada');
        }
        if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
        return data;
    }

    return { get, set, clear, api, goToLogin };
})();
