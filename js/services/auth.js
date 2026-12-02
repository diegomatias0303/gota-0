/* ==========================================================================
   Gota-0 (SIMCRA) - Servicio de Autenticación y Control de Roles (RF-01, RF-02)
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.auth = {
    getCurrentUser: function () {
      try {
        const raw = global.localStorage.getItem(SIMCRA.config.SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },

    getRoleConfig: function (rol) {
      return SIMCRA.config.ROLES[rol] || null;
    },

    /**
     * Valida que la sesión HttpOnly siga activa en el servidor (en modo API).
     */
    verifySession: async function () {
      if (!SIMCRA.repo.isApiMode()) {
        return this.getCurrentUser();
      }
      try {
        const user = await SIMCRA.repo.request('/auth/me');
        global.localStorage.setItem(SIMCRA.config.SESSION_KEY, JSON.stringify(user));
        return user;
      } catch (e) {
        global.localStorage.removeItem(SIMCRA.config.SESSION_KEY);
        return null;
      }
    },

    login: async function (correo, contrasena) {
      const normalized = String(correo || '').trim().toLowerCase();
      if (!normalized || !contrasena) {
        throw new Error('Ingresa tu correo institucional y contraseña.');
      }

      if (SIMCRA.repo.isApiMode()) {
        const sessionUser = await SIMCRA.repo.request('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ correo: normalized, contrasena: contrasena })
        });
        global.localStorage.setItem(SIMCRA.config.SESSION_KEY, JSON.stringify(sessionUser));
        return sessionUser;
      }

      const usuarios = await SIMCRA.repo.list('usuarios');
      const user = usuarios.find(function (u) {
        return String(u.correo || '').trim().toLowerCase() === normalized;
      });

      if (!user) {
        throw new Error('Credenciales incorrectas. Verifica tu correo y contraseña.');
      }
      if (user.estado !== 'Activo') {
        throw new Error('Esta cuenta se encuentra inactiva. Contacta al administrador.');
      }
      if (!SIMCRA.crypto.verifyPassword(contrasena, user.contrasena)) {
        throw new Error('Credenciales incorrectas. Verifica tu correo y contraseña.');
      }

      const sessionUser = {
        id_usuario: user.id_usuario,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol
      };

      global.localStorage.setItem(SIMCRA.config.SESSION_KEY, JSON.stringify(sessionUser));
      await SIMCRA.repo.logAudit('Sesión', 'LOGIN', 'Inicio de sesión exitoso.', sessionUser);
      return sessionUser;
    },

    logout: async function () {
      const user = this.getCurrentUser();
      try {
        if (SIMCRA.repo.isApiMode()) {
          await SIMCRA.repo.request('/auth/logout', { method: 'POST' });
        } else if (user) {
          await SIMCRA.repo.logAudit('Sesión', 'LOGOUT', 'Cierre de sesión de usuario.', user);
        }
      } catch (e) {
        // Ignorar errores de red al cerrar sesión
      }
      global.localStorage.removeItem(SIMCRA.config.SESSION_KEY);
      global.location.href = 'login.html';
    },

    can: function (permission) {
      const user = this.getCurrentUser();
      if (!user) return false;
      const roleCfg = this.getRoleConfig(user.rol);
      return Boolean(roleCfg && roleCfg.can && roleCfg.can[permission]);
    },

    canAccessPage: function (pageKey) {
      const user = this.getCurrentUser();
      if (!user) return false;
      const roleCfg = this.getRoleConfig(user.rol);
      return Boolean(roleCfg && roleCfg.pages && roleCfg.pages.indexOf(pageKey) !== -1);
    },

    requireAuth: function (pageKey) {
      SIMCRA.repo.init();
      const user = this.getCurrentUser();
      if (!user) {
        global.location.href = 'login.html';
        return null;
      }
      if (pageKey && !this.canAccessPage(pageKey)) {
        const roleCfg = this.getRoleConfig(user.rol);
        global.location.href = (roleCfg && roleCfg.home) ? roleCfg.home : 'login.html';
        return null;
      }
      return user;
    },

    getHomeForUser: function (user) {
      const roleCfg = this.getRoleConfig(user && user.rol);
      return (roleCfg && roleCfg.home) ? roleCfg.home : 'dashboard.html';
    }
  };
})(window);
