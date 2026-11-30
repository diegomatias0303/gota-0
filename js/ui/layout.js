/* ==========================================================================
   Gota-0 - Layout Compartido Estilo Windows XP Luna
   Panel de Tareas Explorer, Barra de Título XP, Barra de Tareas y Menú Inicio
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  const NAV_ITEMS = [
    { section: 'Monitoreo', featured: true },
    { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard y Mapa', icon: '🗺️' },
    { key: 'cisternas', href: 'cisternas.html', label: 'Cisternas y Tinacos', icon: '💧' },
    { key: 'consumo', href: 'consumo.html', label: 'Registro de Consumo', icon: '📈' },
    { section: 'Operación y Abasto' },
    { key: 'pipas', href: 'pipas.html', label: 'Pipas y Gastos', icon: '🚛' },
    { key: 'fugas', href: 'fugas.html', label: 'Reporte de Fugas', icon: '🚨', showLeakBadge: true },
    { key: 'mantenimiento', href: 'mantenimiento.html', label: 'Mantenimiento', icon: '🔧' },
    { section: 'Estrategia y Control' },
    { key: 'metas-reportes', href: 'metas-reportes.html', label: 'Metas y Reportes', icon: '🌱' },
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

  function formatClock() {
    const now = new Date();
    return now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }

  function buildTaskGroups(allowedPages, pageKey, pendingLeaks) {
    const groups = [];
    let currentGroup = null;

    NAV_ITEMS.forEach(function (item) {
      if (item.section) {
        currentGroup = { title: item.section, featured: Boolean(item.featured), items: [] };
        groups.push(currentGroup);
        return;
      }
      if (allowedPages.indexOf(item.key) === -1) return;
      if (currentGroup) currentGroup.items.push(item);
    });

    return groups
      .filter(function (g) { return g.items.length > 0; })
      .map(function (g) {
        const linksHtml = g.items.map(function (item) {
          const activeClass = item.key === pageKey ? ' active' : '';
          const badgeHtml = item.showLeakBadge && pendingLeaks > 0
            ? '<span class="nav-badge">' + pendingLeaks + '</span>'
            : '';
          return (
            '<a class="nav-link' + activeClass + '" href="' + item.href + '">' +
            '  <span class="nav-link-icon">' + item.icon + '</span>' +
            '  <span>' + SIMCRA.ui.esc(item.label) + '</span>' +
            badgeHtml +
            '</a>'
          );
        }).join('');

        return (
          '<section class="xp-task-group' + (g.featured ? ' featured' : '') + '">' +
          '  <button type="button" class="xp-task-header" aria-expanded="true">' +
          '    <span>' + SIMCRA.ui.esc(g.title) + '</span>' +
          '    <span class="xp-task-chevron">▲</span>' +
          '  </button>' +
          '  <div class="xp-task-body">' + linksHtml + '</div>' +
          '</section>'
        );
      }).join('');
  }

  function buildStartLinks(allowedPages, pageKey) {
    return NAV_ITEMS
      .filter(function (item) { return !item.section && allowedPages.indexOf(item.key) !== -1; })
      .map(function (item) {
        const activeClass = item.key === pageKey ? ' active' : '';
        return (
          '<a class="xp-start-item' + activeClass + '" href="' + item.href + '">' +
          '  <span>' + item.icon + '</span>' +
          '  <span>' + SIMCRA.ui.esc(item.label) + '</span>' +
          '</a>'
        );
      }).join('');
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
      const currentNav = NAV_ITEMS.find(function (n) { return n.key === pageKey; }) || { icon: '💧', label: opts.title || 'Panel' };

      const navGroupsHtml = buildTaskGroups(allowedPages, pageKey, pendingLeaks);
      const startLinksHtml = buildStartLinks(allowedPages, pageKey);
      const dbModeText = SIMCRA.config.DB_LABEL || (SIMCRA.repo.isApiMode() ? 'PostgreSQL Conectado' : 'Local (Listo para PostgreSQL)');
      const pageTitle = opts.title || SIMCRA.config.APP_NAME;
      const pageSubtitle = opts.subtitle || SIMCRA.config.PLANTEL_FULL;

      // 1. Sidebar estilo Panel de Tareas de Windows XP Explorer
      const sidebarSlot = document.getElementById('appSidebar');
      if (sidebarSlot) {
        sidebarSlot.innerHTML =
          '<div class="sidebar-backdrop" id="sidebarBackdrop"></div>' +
          '<aside class="sidebar" id="sidebarNav" aria-label="Panel de tareas Gota-0">' +
          '  <div class="sidebar-brand">' +
          '    <img src="../assets/logo-simcra.svg" alt="Logo Gota-0">' +
          '    <div>' +
          '      <div class="sidebar-brand-title">' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + '</div>' +
          '      <div class="sidebar-brand-sub">' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <nav class="sidebar-nav">' + navGroupsHtml + '</nav>' +
          '  <div class="sidebar-footer">' +
          '    <div class="user-pill">' +
          '      <div class="user-avatar">' + SIMCRA.ui.esc(getInitials(user.nombre)) + '</div>' +
          '      <div class="user-meta">' +
          '        <div class="user-name">' + SIMCRA.ui.esc(user.nombre) + '</div>' +
          '        <div class="user-role">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + '</div>' +
          '      </div>' +
          '    </div>' +
          '    <button type="button" class="btn-logout" id="btnLogout">🔑 Cerrar sesión</button>' +
          '  </div>' +
          '</aside>';
      }

      // 2. Topbar: Barra de Título XP + Barra de Dirección Explorer
      const topbarSlot = document.getElementById('appTopbar');
      if (topbarSlot) {
        topbarSlot.innerHTML =
          '<div class="topbar-wrap no-print">' +
          '  <div class="xp-titlebar">' +
          '    <div class="xp-titlebar-left">' +
          '      <button type="button" class="menu-toggle" id="btnMenuToggle" aria-label="Abrir menú">☰</button>' +
          '      <img src="../assets/logo-simcra.svg" alt="" class="xp-titlebar-icon">' +
          '      <span class="xp-titlebar-text">' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' — ' + SIMCRA.ui.esc(pageTitle) + ' · ' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</span>' +
          '    </div>' +
          '    <div class="xp-win-controls">' +
          '      <button type="button" class="xp-win-btn" id="btnXpMin" title="Ir al inicio de la página">_</button>' +
          '      <button type="button" class="xp-win-btn" id="btnXpMax" title="Pantalla completa">□</button>' +
          '      <button type="button" class="xp-win-btn xp-win-close" id="btnXpClose" title="Cerrar sesión">✕</button>' +
          '    </div>' +
          '  </div>' +
          '  <header class="topbar">' +
          '    <div class="topbar-left">' +
          '      <span class="xp-address-label">Dirección</span>' +
          '      <div class="xp-address-bar" title="' + SIMCRA.ui.esc(pageSubtitle) + '">' +
          '        <span>' + currentNav.icon + '</span>' +
          '        <span class="xp-address-path">C:\\CBTis166\\Gota-0\\' + SIMCRA.ui.esc(currentNav.label) + '</span>' +
          '        <span class="xp-address-sub">— ' + SIMCRA.ui.esc(pageSubtitle) + '</span>' +
          '      </div>' +
          '    </div>' +
          '    <div class="topbar-right">' +
          '      <span class="db-mode-chip" title="Arquitectura lista para conectar backend REST + PostgreSQL">' +
          '        <span class="db-mode-dot"></span>' + SIMCRA.ui.esc(dbModeText) +
          '      </span>' +
          '      <button type="button" class="alerts-trigger" id="btnAlertsModal">' +
          '        <span>🔔 Alertas</span>' +
          '        <span class="alerts-count' + (alerts.length === 0 ? ' zero' : '') + '">' + alerts.length + '</span>' +
          '      </button>' +
          '    </div>' +
          '  </header>' +
          '</div>';
      }

      // 3. Footer -> Barra de Tareas clásica Windows XP Luna + Menú Inicio
      const footerSlot = document.getElementById('appFooter');
      if (footerSlot) {
        footerSlot.innerHTML =
          '<div class="xp-start-menu no-print" id="xpStartMenu" role="menu" aria-label="Menú Inicio de Gota-0">' +
          '  <div class="xp-start-header">' +
          '    <div class="user-avatar">' + SIMCRA.ui.esc(getInitials(user.nombre)) + '</div>' +
          '    <div>' +
          '      <div class="xp-start-user-name">' + SIMCRA.ui.esc(user.nombre) + '</div>' +
          '      <div class="xp-start-user-role">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + ' · ' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <div class="xp-start-body">' +
          '    <div class="xp-start-col-left">' + startLinksHtml + '</div>' +
          '    <div class="xp-start-col-right">' +
          '      <div class="xp-start-info-box">' +
          '        <strong>' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' v' + SIMCRA.config.VERSION + '</strong><br>' +
          '        <span>' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</span>' +
          '      </div>' +
          '      <div class="xp-start-info-box">' +
          '        <strong>Comunidad:</strong><br>' +
          '        <span>' + SIMCRA.ui.fmtNumber(snapshot.settings.poblacion_alumnos) + ' alumnos</span>' +
          '      </div>' +
          '      <button type="button" class="xp-start-item" id="btnStartAlerts">' +
          '        <span>🔔</span><span>Centro de Alertas (' + alerts.length + ')</span>' +
          '      </button>' +
          '    </div>' +
          '  </div>' +
          '  <div class="xp-start-footer">' +
          '    <button type="button" class="xp-start-action power" id="btnStartLogout">⏻ Cerrar sesión</button>' +
          '  </div>' +
          '</div>' +
          '<footer class="xp-taskbar no-print" role="contentinfo">' +
          '  <button type="button" class="xp-start-btn" id="btnXpStart" aria-expanded="false" aria-controls="xpStartMenu">' +
          '    <img src="../assets/logo-simcra.svg" alt="">' +
          '    <span>Inicio</span>' +
          '  </button>' +
          '  <div class="xp-taskbar-tasks">' +
          '    <div class="xp-task-tab" title="' + SIMCRA.ui.esc(pageTitle) + '">' +
          '      <span>' + currentNav.icon + '</span>' +
          '      <span>' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' - ' + SIMCRA.ui.esc(currentNav.label) + '</span>' +
          '    </div>' +
          '    <span class="xp-taskbar-meta">' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + ' · ' + SIMCRA.ui.esc(SIMCRA.config.MODULO) + ' · ' + SIMCRA.ui.fmtNumber(snapshot.settings.poblacion_alumnos) + ' alumnos</span>' +
          '  </div>' +
          '  <div class="xp-tray">' +
          '    <button type="button" class="xp-tray-btn" id="btnTrayAlerts" title="Ver alertas activas">' +
          '      <span>🔔</span><span>' + alerts.length + '</span>' +
          '    </button>' +
          '    <span class="xp-clock" id="xpTrayClock">' + formatClock() + '</span>' +
          '  </div>' +
          '</footer>';
      }

      // Eventos de grupos colapsables Explorer
      document.querySelectorAll('.xp-task-header').forEach(function (hdr) {
        hdr.addEventListener('click', function () {
          const grp = hdr.closest('.xp-task-group');
          if (!grp) return;
          const collapsed = grp.classList.toggle('collapsed');
          hdr.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        });
      });

      // Eventos de menú móvil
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

      // Menú Inicio XP
      const startBtn = document.getElementById('btnXpStart');
      const startMenu = document.getElementById('xpStartMenu');
      function closeStartMenu() {
        if (startMenu) startMenu.classList.remove('open');
        if (startBtn) {
          startBtn.classList.remove('open');
          startBtn.setAttribute('aria-expanded', 'false');
        }
      }
      if (startBtn && startMenu) {
        startBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const isOpen = startMenu.classList.toggle('open');
          startBtn.classList.toggle('open', isOpen);
          startBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
        document.addEventListener('click', function (ev) {
          if (!startMenu.contains(ev.target) && !startBtn.contains(ev.target)) {
            closeStartMenu();
          }
        });
      }

      // Controles de ventana XP
      const minBtn = document.getElementById('btnXpMin');
      if (minBtn) {
        minBtn.addEventListener('click', function () {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }
      const maxBtn = document.getElementById('btnXpMax');
      if (maxBtn) {
        maxBtn.addEventListener('click', function () {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function () {});
          } else if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(function () {});
          }
        });
      }
      const closeWinBtn = document.getElementById('btnXpClose');
      if (closeWinBtn) {
        closeWinBtn.addEventListener('click', function () {
          if (confirm('¿Deseas cerrar tu sesión en Gota-0?')) {
            SIMCRA.auth.logout();
          }
        });
      }

      // Logout
      const logoutBtn = document.getElementById('btnLogout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
          SIMCRA.auth.logout();
        });
      }
      const startLogoutBtn = document.getElementById('btnStartLogout');
      if (startLogoutBtn) {
        startLogoutBtn.addEventListener('click', function () {
          SIMCRA.auth.logout();
        });
      }

      // Alertas (topbar, tray y menú inicio)
      function openAlerts() {
        closeStartMenu();
        SIMCRA.layout.showAlertsModal(alerts);
      }
      const alertsBtn = document.getElementById('btnAlertsModal');
      if (alertsBtn) alertsBtn.addEventListener('click', openAlerts);
      const trayAlertsBtn = document.getElementById('btnTrayAlerts');
      if (trayAlertsBtn) trayAlertsBtn.addEventListener('click', openAlerts);
      const startAlertsBtn = document.getElementById('btnStartAlerts');
      if (startAlertsBtn) startAlertsBtn.addEventListener('click', openAlerts);

      // Reloj en vivo de la bandeja del sistema
      const clockEl = document.getElementById('xpTrayClock');
      if (clockEl) {
        setInterval(function () {
          clockEl.textContent = formatClock();
        }, 15000);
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
            '    <div class="xs fw-700" style="text-transform:uppercase;opacity:.85;">' + SIMCRA.ui.esc(a.tipo) + '</div>' +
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
