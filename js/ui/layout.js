/* ==========================================================================
   SIMCRA - Layout Compartido (Sidebar por Rol, Topbar y Centro de Alertas)
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  const NAV_ITEMS = [
    { section: 'Monitoreo' },
    { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard y Mapa', icon: '🗺️' },
    { key: 'cisternas', href: 'cisternas.html', label: 'Cisternas y Tinacos', icon: '💧' },
    { key: 'consumo', href: 'consumo.html', label: 'Registro de Consumo', icon: '📈' },
    { section: 'Operación y Abasto' },
    { key: 'pipas', href: 'pipas.html', label: 'Pipas y Gastos', icon: '🚛' },
    { key: 'fugas', href: 'fugas.html', label: 'Reporte de Fugas', icon: '🚨', showLeakBadge: true },
    { key: 'mantenimiento', href: 'mantenimiento.html', label: 'Mantenimiento', icon: '🔧' },
    { section: 'Estrategia y Control' },
    { key: 'metas-reportes', href: 'metas-reportes.html', label: 'Metas, Impacto y Reportes', icon: '🌱' },
    { key: 'usuarios', href: 'usuarios.html', label: 'Usuarios y Bitácora', icon: '🛡️' }
  ];

  function getInitials(name) {
    return String(name || 'US')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(function (p) { return p[0].toUpperCase(); })
      .join('');
  }

  SIMCRA.layout = {
    mount: async function (opts) {
      const pageKey = opts.pageKey;
      const user = SIMCRA.auth.requireAuth(pageKey);
      if (!user) return null;

      const snapshot = await SIMCRA.repo.getAllSnapshot();
      const alerts = SIMCRA.alerts.evaluate(snapshot);
      const pendingLeaks = (snapshot.fugas || []).filter(function (f) {
        return f.estado !== 'Atendida';
      }).length;

      const roleCfg = SIMCRA.auth.getRoleConfig(user.rol);
      const allowedPages = (roleCfg && roleCfg.pages) || [];

      // Construir navegación filtrada por rol (RF-02)
      let navHtml = '';
      let pendingSection = null;
      NAV_ITEMS.forEach(function (item) {
        if (item.section) {
          pendingSection = item.section;
          return;
        }
        if (allowedPages.indexOf(item.key) === -1) return;

        if (pendingSection) {
          navHtml += '<div class="nav-section-label">' + SIMCRA.ui.esc(pendingSection) + '</div>';
          pendingSection = null;
        }
        const activeClass = item.key === pageKey ? ' active' : '';
        const badgeHtml = item.showLeakBadge && pendingLeaks > 0
          ? '<span class="nav-badge">' + pendingLeaks + '</span>'
          : '';
        navHtml +=
          '<a class="nav-link' + activeClass + '" href="' + item.href + '">' +
          '  <span class="nav-link-icon">' + item.icon + '</span>' +
          '  <span>' + SIMCRA.ui.esc(item.label) + '</span>' +
          badgeHtml +
          '</a>';
      });

      const dbModeText = SIMCRA.config.DB_LABEL || (SIMCRA.repo.isApiMode() ? 'PostgreSQL Conectado' : 'Local (Listo para PostgreSQL)');

      const sidebarSlot = document.getElementById('appSidebar');
      if (sidebarSlot) {
        sidebarSlot.innerHTML =
          '<div class="sidebar-backdrop" id="sidebarBackdrop"></div>' +
          '<aside class="sidebar" id="sidebarNav" aria-label="Navegación principal">' +
          '  <div class="sidebar-brand">' +
          '    <img src="../assets/logo-simcra.svg" alt="Logo Gota-0">' +
          '    <div>' +
          '      <div class="sidebar-brand-title">' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + '</div>' +
          '      <div class="sidebar-brand-sub">' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <nav class="sidebar-nav">' + navHtml + '</nav>' +
          '  <div class="sidebar-footer">' +
          '    <div class="user-pill">' +
          '      <div class="user-avatar">' + SIMCRA.ui.esc(getInitials(user.nombre)) + '</div>' +
          '      <div class="user-meta">' +
          '        <div class="user-name">' + SIMCRA.ui.esc(user.nombre) + '</div>' +
          '        <div class="user-role">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + '</div>' +
          '      </div>' +
          '    </div>' +
          '    <button type="button" class="btn-logout" id="btnLogout">Cerrar sesión</button>' +
          '  </div>' +
          '</aside>';
      }

      const topbarSlot = document.getElementById('appTopbar');
      if (topbarSlot) {
        topbarSlot.innerHTML =
          '<header class="topbar">' +
          '  <div class="topbar-left">' +
          '    <button type="button" class="menu-toggle" id="btnMenuToggle" aria-label="Abrir menú">☰</button>' +
          '    <div>' +
          '      <h1 class="topbar-title">' + SIMCRA.ui.esc(opts.title || SIMCRA.config.APP_NAME) + '</h1>' +
          '      <p class="topbar-subtitle">' + SIMCRA.ui.esc(opts.subtitle || SIMCRA.config.PLANTEL_FULL) + '</p>' +
          '    </div>' +
          '  </div>' +
          '  <div class="topbar-right">' +
          '    <span class="db-mode-chip" title="Arquitectura lista para conectar backend REST + PostgreSQL">' +
          '      <span class="db-mode-dot"></span>' + SIMCRA.ui.esc(dbModeText) +
          '    </span>' +
          '    <button type="button" class="alerts-trigger" id="btnAlertsModal">' +
          '      <span>Alertas</span>' +
          '      <span class="alerts-count' + (alerts.length === 0 ? ' zero' : '') + '">' + alerts.length + '</span>' +
          '    </button>' +
          '  </div>' +
          '</header>';
      }

      const footerSlot = document.getElementById('appFooter');
      if (footerSlot) {
        footerSlot.innerHTML =
          '<footer class="app-footer no-print">' +
          '  <span><strong>' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' v' + SIMCRA.config.VERSION + '</strong> · ' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL_FULL) + '</span>' +
          '  <span>Módulo: ' + SIMCRA.ui.esc(SIMCRA.config.MODULO) + ' · Población configurada: ' + SIMCRA.ui.fmtNumber(snapshot.settings.poblacion_alumnos) + ' alumnos</span>' +
          '</footer>';
      }

      // Eventos de menú móvil, logout y modal de alertas
      const sidebarEl = document.getElementById('sidebarNav');
      const backdropEl = document.getElementById('sidebarBackdrop');
      const toggleBtn = document.getElementById('btnMenuToggle');

      function closeMenu() {
        if (sidebarEl) sidebarEl.classList.remove('open');
        if (backdropEl) backdropEl.classList.remove('open');
      }

      if (toggleBtn) {
        toggleBtn.addEventListener('click', function () {
          if (sidebarEl) sidebarEl.classList.toggle('open');
          if (backdropEl) backdropEl.classList.toggle('open');
        });
      }
      if (backdropEl) backdropEl.addEventListener('click', closeMenu);

      const logoutBtn = document.getElementById('btnLogout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
          SIMCRA.auth.logout();
        });
      }

      const alertsBtn = document.getElementById('btnAlertsModal');
      if (alertsBtn) {
        alertsBtn.addEventListener('click', function () {
          SIMCRA.layout.showAlertsModal(alerts);
        });
      }

      return { user: user, snapshot: snapshot, alerts: alerts };
    },

    showAlertsModal: function (alerts) {
      let bodyHtml = '';
      if (!alerts || !alerts.length) {
        bodyHtml =
          '<div class="alert-item eco">' +
          '  <div><div class="alert-item-title">Sin alertas activas</div>' +
          '  <div class="alert-item-desc">Los niveles de cisternas y el consumo se encuentran dentro de los rangos esperados.</div></div>' +
          '</div>';
      } else {
        bodyHtml = alerts.map(function (a) {
          return (
            '<div class="alert-item ' + SIMCRA.ui.esc(a.severity) + '">' +
            '  <div style="flex:1">' +
            '    <div class="xs fw-700" style="text-transform:uppercase;opacity:.8;">' + SIMCRA.ui.esc(a.tipo) + '</div>' +
            '    <div class="alert-item-title">' + SIMCRA.ui.esc(a.titulo) + '</div>' +
            '    <div class="alert-item-desc">' + SIMCRA.ui.esc(a.descripcion) + '</div>' +
            '  </div>' +
            '  <a class="btn btn-outline btn-sm" href="' + SIMCRA.ui.esc(a.link) + '">Ver</a>' +
            '</div>'
          );
        }).join('');
      }

      SIMCRA.ui.openModal({
        title: 'Centro de Alertas Activas (' + (alerts ? alerts.length : 0) + ')',
        bodyHtml: bodyHtml
      });
    }
  };
})(window);
