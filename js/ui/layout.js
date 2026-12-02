/* ==========================================================================
   Gota-0 - Layout Retro Portal Web 2000s + Internet Explorer 6 / Windows XP
   Marco IE6, Banner 2000s con Contador LCD y Marquee, Menú Separado por
   Monitoreo / Reportes / Historiales / Gestión, Badges 88x31 y Taskbar XP
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  // Navegación separada estrictamente: Monitoreo | Reportes | Historiales | Administración
  const NAV_ITEMS = [
    { section: 'Monitoreo Vivo', featured: true },
    { key: 'dashboard', href: 'dashboard.html#mapa', label: 'Mapa Hidráulico' },
    { key: 'dashboard', sub: 'indicadores', href: 'dashboard.html#indicadores', label: 'Indicadores (%)' },
    { key: 'cisternas', href: 'cisternas.html#resumen', label: 'Cisternas y Tinacos' },
    { key: 'consumo', href: 'consumo.html#indicadores', label: 'Consumo Diario' },
    { section: 'Reportes y Captura' },
    { key: 'fugas', sub: 'reportar', href: 'fugas.html#reportar', label: 'Reportar Fuga', needPerm: 'reportLeak' },
    { key: 'fugas', sub: 'activos', href: 'fugas.html#activos', label: 'Fugas Activas', showLeakBadge: true },
    { key: 'metas-reportes', sub: 'reporte', href: 'metas-reportes.html#reporte', label: 'Reporte Antes/Después' },
    { key: 'pipas', sub: 'resumen', href: 'pipas.html#resumen', label: 'Pipas y Gastos' },
    { section: 'Historiales Separados' },
    { key: 'cisternas', sub: 'historial', href: 'cisternas.html#historial', label: 'Hist. Lecturas' },
    { key: 'consumo', sub: 'historico', href: 'consumo.html#historico', label: 'Hist. Consumos' },
    { key: 'pipas', sub: 'historial', href: 'pipas.html#historial', label: 'Hist. Pipas' },
    { key: 'fugas', sub: 'historial', href: 'fugas.html#historial', label: 'Hist. Fugas Atendidas' },
    { key: 'mantenimiento', sub: 'historial', href: 'mantenimiento.html#historial', label: 'Hist. Mantenimiento' },
    { section: 'Sistema y Metas' },
    { key: 'mantenimiento', sub: 'resumen', href: 'mantenimiento.html#resumen', label: 'Mantenimiento' },
    { key: 'metas-reportes', sub: 'metas', href: 'metas-reportes.html#metas', label: 'Metas y Ahorro' },
    { key: 'usuarios', href: 'usuarios.html#directorio', label: 'Usuarios y Bitácora' }
  ];

  const START_MENU_PAGES = [
    { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard y Mapa' },
    { key: 'cisternas', href: 'cisternas.html', label: 'Cisternas y Tinacos' },
    { key: 'consumo', href: 'consumo.html', label: 'Registro de Consumo' },
    { key: 'pipas', href: 'pipas.html', label: 'Pipas y Gastos' },
    { key: 'fugas', href: 'fugas.html', label: 'Reportes e Historial de Fugas' },
    { key: 'mantenimiento', href: 'mantenimiento.html', label: 'Mantenimiento' },
    { key: 'metas-reportes', href: 'metas-reportes.html', label: 'Metas e Impacto' },
    { key: 'usuarios', href: 'usuarios.html', label: 'Usuarios y Bitácora' }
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

  function formatRetroDate() {
    const now = new Date();
    return now.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  }

  function getHitCounterDigits() {
    let count = 1660;
    try {
      const stored = parseInt(global.localStorage.getItem('gota0_retro_hits') || '1660', 10);
      count = isNaN(stored) ? 1660 : stored;
      if (!global.sessionStorage.getItem('gota0_hit_counted')) {
        count += 1;
        global.localStorage.setItem('gota0_retro_hits', String(count));
        global.sessionStorage.setItem('gota0_hit_counted', '1');
      }
    } catch (e) { /* ignore */ }
    return String(count).padStart(6, '0').split('');
  }

  function buildTaskGroups(allowedPages, pageKey, pendingLeaks) {
    const groups = [];
    let currentGroup = null;
    const currentHash = (global.location.hash || '').replace(/^#/, '');

    NAV_ITEMS.forEach(function (item) {
      if (item.section) {
        currentGroup = { title: item.section, featured: Boolean(item.featured), items: [] };
        groups.push(currentGroup);
        return;
      }
      if (allowedPages.indexOf(item.key) === -1) return;
      if (item.needPerm && !SIMCRA.auth.can(item.needPerm)) return;
      if (currentGroup) currentGroup.items.push(item);
    });

    return groups
      .filter(function (g) { return g.items.length > 0; })
      .map(function (g) {
        const linksHtml = g.items.map(function (item) {
          const isActive = item.key === pageKey && (!item.sub || item.sub === currentHash || (!currentHash && item.href.indexOf('#') === -1));
          const badgeHtml = item.showLeakBadge && pendingLeaks > 0
            ? '<span class="nav-badge">' + pendingLeaks + '</span>'
            : '';
          return (
            '<a class="nav-link' + (isActive ? ' active' : '') + '" href="' + item.href + '">' +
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
    return START_MENU_PAGES
      .filter(function (item) { return allowedPages.indexOf(item.key) !== -1; })
      .map(function (item) {
        const activeClass = item.key === pageKey ? ' active' : '';
        return (
          '<a class="xp-start-item' + activeClass + '" href="' + item.href + '">' +
          '  <span>▸</span>' +
          '  <span>' + SIMCRA.ui.esc(item.label) + '</span>' +
          '</a>'
        );
      }).join('');
  }

  function buildQuickLaunch(allowedPages) {
    const quick = [
      { key: 'dashboard', href: 'dashboard.html#mapa', label: 'Mapa' },
      { key: 'fugas', href: 'fugas.html#activos', label: 'Fugas' },
      { key: 'metas-reportes', href: 'metas-reportes.html#reporte', label: 'Reportes' }
    ];
    return quick
      .filter(function (item) { return allowedPages.indexOf(item.key) !== -1; })
      .map(function (item) {
        return '<a class="xp-ql-icon" href="' + item.href + '" title="' + SIMCRA.ui.esc(item.label) + '">[' + SIMCRA.ui.esc(item.label) + ']</a>';
      })
      .join('');
  }

  function showLoadError(message) {
    const main = document.querySelector('.page-content');
    if (!main) return;
    main.innerHTML =
      '<div class="card" style="max-width:520px;margin:2rem auto;">' +
      '  <div class="card-header"><h2 class="card-title">Error de conexión</h2></div>' +
      '  <div class="card-body">' +
      '    <p class="small mb-2">' + SIMCRA.ui.esc(message || 'Ocurrió un error al cargar los datos.') + '</p>' +
      '    <div class="flex gap-1 flex-wrap">' +
      '      <button type="button" class="btn btn-primary" onclick="window.location.reload()">Reintentar</button>' +
      '      <a href="login.html" class="btn btn-outline">Ir al inicio de sesión</a>' +
      '    </div>' +
      '  </div>' +
      '</div>';
  }

  SIMCRA.layout = {
    mount: async function (opts) {
      const pageKey = opts.pageKey;
      let user = SIMCRA.auth.requireAuth(pageKey);
      if (!user) return null;

      let snapshot = null;
      try {
        if (SIMCRA.repo.isApiMode()) {
          const verified = await SIMCRA.auth.verifySession();
          if (!verified) {
            global.location.href = 'login.html';
            return null;
          }
          user = verified;
          if (pageKey && !SIMCRA.auth.canAccessPage(pageKey)) {
            global.location.href = SIMCRA.auth.getHomeForUser(user);
            return null;
          }
        }
        snapshot = await SIMCRA.repo.getAllSnapshot();
      } catch (err) {
        showLoadError(err && err.message);
        return null;
      }

      const alerts = SIMCRA.alerts.evaluate(snapshot);
      const pendingLeaks = (snapshot.fugas || []).filter(function (f) {
        return f.estado !== 'Atendida';
      }).length;
      const hydro = SIMCRA.metrics.getHydraulicSummary(snapshot);
      const impact = SIMCRA.metrics.getImpactComparison(snapshot);

      const roleCfg = SIMCRA.auth.getRoleConfig(user.rol);
      const allowedPages = (roleCfg && roleCfg.pages) || [];
      const homeHref = SIMCRA.auth.getHomeForUser(user);
      const pageTitle = opts.title || SIMCRA.config.APP_NAME;
      const pageSubtitle = opts.subtitle || SIMCRA.config.PLANTEL_FULL;
      const dbModeText = SIMCRA.repo.isApiMode() ? 'PG-SQL ONLINE' : 'LOCAL-DB READY';

      const navGroupsHtml = buildTaskGroups(allowedPages, pageKey, pendingLeaks);
      const startLinksHtml = buildStartLinks(allowedPages, pageKey);
      const quickLaunchHtml = buildQuickLaunch(allowedPages);
      const digitsHtml = getHitCounterDigits().map(function (d) {
        return '<span class="retro-digit">' + d + '</span>';
      }).join('');

      const marqueeText =
        '+++ PORTAL GOTA-0 CBTis No. 166 +++ ' +
        'ALMACENAMIENTO TOTAL: ' + hydro.pctTotal + '% (' + SIMCRA.ui.fmtLiters(hydro.dispTotal) + ') +++ ' +
        'ALERTAS ACTIVAS: ' + alerts.length + ' +++ ' +
        'FUGAS ACTIVAS: ' + pendingLeaks + ' +++ ' +
        'AHORRO VS LÍNEA BASE: -' + Math.abs(impact.reduccionPct) + '% +++ ' +
        'CLIC EN CUALQUIER DATO O PORCENTAJE PARA ABRIR SU EXPEDIENTE COMPLETO +++';

      // 1. Cabecera Internet Explorer 6 + Banner Portal 2000s + Marquee
      const topbarSlot = document.getElementById('appTopbar');
      if (topbarSlot) {
        topbarSlot.innerHTML =
          '<div class="topbar-wrap no-print">' +
          '  <div class="xp-titlebar">' +
          '    <div class="xp-titlebar-left">' +
          '      <button type="button" class="menu-toggle" id="btnMenuToggle" aria-label="Menú">☰</button>' +
          '      <img src="../assets/logo-simcra.svg" alt="" class="xp-titlebar-icon">' +
          '      <span class="xp-titlebar-text">' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' — ' + SIMCRA.ui.esc(pageTitle) + ' — Microsoft Internet Explorer</span>' +
          '    </div>' +
          '    <div class="xp-win-controls">' +
          '      <button type="button" class="xp-win-btn" id="btnXpMin" title="Ir arriba">_</button>' +
          '      <button type="button" class="xp-win-btn" id="btnXpMax" title="Pantalla completa">□</button>' +
          '      <button type="button" class="xp-win-btn xp-win-close" id="btnXpClose" title="Cerrar sesión">✕</button>' +
          '    </div>' +
          '  </div>' +
          '  <div class="xp-menubar" role="menubar">' +
          '    <div class="xp-menubar-items">' +
          '      <div class="xp-menu-wrap">' +
          '        <button type="button" class="xp-menu-trigger" data-xp-menu><u>A</u>rchivo</button>' +
          '        <div class="xp-menu-dropdown">' +
          '          <a class="xp-menu-action" href="' + SIMCRA.ui.esc(homeHref) + '">Inicio de mi perfil</a>' +
          '          <button type="button" class="xp-menu-action" id="menuPrint">Imprimir vista actual...</button>' +
          '          <div class="xp-menu-sep"></div>' +
          '          <button type="button" class="xp-menu-action" id="menuLogout">Cerrar sesión</button>' +
          '        </div>' +
          '      </div>' +
          '      <div class="xp-menu-wrap">' +
          '        <button type="button" class="xp-menu-trigger" data-xp-menu><u>V</u>er</button>' +
          '        <div class="xp-menu-dropdown">' +
          '          <button type="button" class="xp-menu-action" id="menuRefresh">Actualizar datos (F5)</button>' +
          '          <button type="button" class="xp-menu-action" id="menuFullscreen">Pantalla completa (F11)</button>' +
          '        </div>' +
          '      </div>' +
          '      <div class="xp-menu-wrap">' +
          '        <button type="button" class="xp-menu-trigger" data-xp-menu><u>F</u>avoritos</button>' +
          '        <div class="xp-menu-dropdown">' +
                     (allowedPages.indexOf('dashboard') !== -1 ? '<a class="xp-menu-action" href="dashboard.html#mapa">Mapa Hidráulico en Vivo</a>' : '') +
                     (allowedPages.indexOf('fugas') !== -1 ? '<a class="xp-menu-action" href="fugas.html#activos">Reportes de Fugas Activas</a>' : '') +
                     (allowedPages.indexOf('fugas') !== -1 ? '<a class="xp-menu-action" href="fugas.html#historial">Historial de Fugas</a>' : '') +
                     (allowedPages.indexOf('metas-reportes') !== -1 ? '<a class="xp-menu-action" href="metas-reportes.html#reporte">Reporte Antes vs Después</a>' : '') +
          '        </div>' +
          '      </div>' +
          '      <div class="xp-menu-wrap">' +
          '        <button type="button" class="xp-menu-trigger" data-xp-menu><u>H</u>erramientas</button>' +
          '        <div class="xp-menu-dropdown">' +
          '          <button type="button" class="xp-menu-action" id="menuAlerts">Centro de Alertas [' + alerts.length + ']</button>' +
          '        </div>' +
          '      </div>' +
          '      <div class="xp-menu-wrap">' +
          '        <button type="button" class="xp-menu-trigger" data-xp-menu>A<u>y</u>uda</button>' +
          '        <div class="xp-menu-dropdown">' +
          '          <button type="button" class="xp-menu-action" id="menuAbout">Acerca de Gota-0 · CBTis 166</button>' +
          '        </div>' +
          '      </div>' +
          '    </div>' +
          '    <span class="ie-throbber"><span class="ie-throbber-dot"></span>GOTA-0 IE6</span>' +
          '  </div>' +
          '  <div class="xp-toolbar">' +
          '    <div class="xp-toolbar-group">' +
          '      <button type="button" class="xp-tb-btn" id="btnTbBack"><span class="xp-tb-orb">◀</span><span>Atrás</span></button>' +
          '      <a class="xp-tb-btn" href="' + SIMCRA.ui.esc(homeHref) + '"><span>Inicio</span></a>' +
          '      <span class="xp-tb-sep"></span>' +
          '      <button type="button" class="xp-tb-btn" id="btnTbRefresh"><span>Actualizar</span></button>' +
          '      <button type="button" class="xp-tb-btn" id="btnTbAbout"><span>Acerca de</span></button>' +
          '    </div>' +
          '    <div class="topbar-right">' +
          '      <span class="db-mode-chip"><span class="db-mode-dot"></span>' + SIMCRA.ui.esc(dbModeText) + '</span>' +
          '      <button type="button" class="alerts-trigger" id="btnAlertsModal">' +
          '        <span>ALERTAS</span>' +
          '        <span class="alerts-count' + (alerts.length === 0 ? ' zero' : '') + '">' + alerts.length + '</span>' +
          '      </button>' +
          '    </div>' +
          '  </div>' +
          '  <header class="topbar">' +
          '    <div class="topbar-left">' +
          '      <span class="xp-address-label">Dirección</span>' +
          '      <div class="xp-address-bar">' +
          '        <span class="xp-address-path">http://intranet.cbtis166.edu.mx/gota-0/' + SIMCRA.ui.esc(pageKey) + '.html</span>' +
          '      </div>' +
          '      <button type="button" class="xp-go-btn" id="btnXpGo"><span class="xp-go-arrow">▶</span><span>Ir</span></button>' +
          '    </div>' +
          '  </header>' +
          '  <div class="retro-portal-banner">' +
          '    <div class="retro-banner-left">' +
          '      <img src="../assets/logo-simcra.svg" alt="Gota-0" class="retro-banner-logo">' +
          '      <div>' +
          '        <div class="retro-banner-title"><span>GOTA-0</span><span class="retro-banner-tag">PORTAL WEB 2000</span></div>' +
          '        <div class="retro-banner-sub">CBTis No. 166 · Red Hidráulica Escolar</div>' +
          '      </div>' +
          '    </div>' +
          '    <div class="retro-banner-right">' +
          '      <div class="retro-counter-box" title="Contador de visitas del portal">' +
          '        <span class="retro-counter-lbl">Visitas</span>' +
          '        <span class="retro-counter-digits">' + digitsHtml + '</span>' +
          '      </div>' +
          '      <span class="retro-date-pill">' + formatRetroDate() + '</span>' +
          '    </div>' +
          '  </div>' +
          '  <div class="retro-marquee-bar" id="retroMarqueeBtn" title="Clic para abrir el Centro de Alertas">' +
          '    <span class="retro-marquee-tag' + (alerts.length === 0 ? ' ok' : '') + '">' + (alerts.length ? 'ALERTA [' + alerts.length + ']' : 'ESTADO OK') + '</span>' +
          '    <div class="retro-marquee-viewport">' +
          '      <div class="retro-marquee-track">' + SIMCRA.ui.esc(marqueeText + '     ' + marqueeText) + '</div>' +
          '    </div>' +
          '  </div>' +
          '</div>';
      }

      // 2. Sidebar Portal 2000s / Panel de Tareas XP
      const sidebarSlot = document.getElementById('appSidebar');
      if (sidebarSlot) {
        sidebarSlot.innerHTML =
          '<div class="sidebar-backdrop" id="sidebarBackdrop"></div>' +
          '<aside class="sidebar" id="sidebarNav" aria-label="Menú del portal Gota-0">' +
          '  <nav class="sidebar-nav">' + navGroupsHtml + '</nav>' +
          '  <div class="sidebar-footer">' +
          '    <div class="user-pill">' +
          '      <div class="user-avatar">' + SIMCRA.ui.esc(getInitials(user.nombre)) + '</div>' +
          '      <div class="user-meta">' +
          '        <div class="user-name">' + SIMCRA.ui.esc(user.nombre) + '</div>' +
          '        <div class="user-role">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + '</div>' +
          '      </div>' +
          '    </div>' +
          '    <button type="button" class="btn-logout" id="btnLogout">Cerrar Sesión</button>' +
          '  </div>' +
          '</aside>';
      }

      // Inyectar botón [?] en la cabecera de la página para ver la guía completa bajo demanda
      const pageHeader = document.querySelector('.page-header');
      if (pageHeader) {
        const h1 = pageHeader.querySelector('h1');
        if (h1 && !pageHeader.querySelector('.btn-info-retro')) {
          const wrap = document.createElement('div');
          wrap.className = 'page-header-title-row';
          const infoBtn = document.createElement('button');
          infoBtn.type = 'button';
          infoBtn.className = 'btn-info-retro no-print';
          infoBtn.textContent = '?';
          infoBtn.title = 'Ver descripción de este módulo';
          infoBtn.addEventListener('click', function () {
            SIMCRA.ui.openModal({
              title: 'Información · ' + pageTitle,
              bodyHtml: SIMCRA.ui.buildDetailBody(
                [
                  { k: 'Módulo', v: pageTitle },
                  { k: 'Plantel', v: SIMCRA.config.PLANTEL },
                  { k: 'Perfil activo', v: (roleCfg ? roleCfg.label : user.rol) },
                  { k: 'Persistencia', v: dbModeText }
                ],
                pageSubtitle + ' Cada pestaña separa vistas, reportes e historiales; haz clic en cualquier cifra o porcentaje para abrir su contenido completo.'
              )
            });
          });
          h1.parentNode.insertBefore(wrap, h1);
          wrap.appendChild(h1);
          wrap.appendChild(infoBtn);
        }
      }

      // Inyectar pie interno del portal 2000s con badges 88x31 al final de .app-main
      const appMain = document.querySelector('.app-main');
      if (appMain && !appMain.querySelector('.retro-portal-footer')) {
        const portalFoot = document.createElement('div');
        portalFoot.className = 'retro-portal-footer no-print';
        portalFoot.innerHTML =
          '<div class="retro-badges-row">' +
          '  <span class="retro-88x31"><span class="b-l">GOTA-0</span><span class="b-r">v2.0</span></span>' +
          '  <span class="retro-88x31 blue"><span class="b-l">CBTis</span><span class="b-r">166</span></span>' +
          '  <span class="retro-88x31 eco"><span class="b-l">AGUA</span><span class="b-r">OK</span></span>' +
          '  <span class="retro-88x31 orange"><span class="b-l">WIN XP</span><span class="b-r">IE 6.0</span></span>' +
          '  <span class="retro-88x31"><span class="b-l">SQL</span><span class="b-r">PG-16</span></span>' +
          '</div>' +
          '<div>© 2026 Portal Gota-0 · CBTis No. 166 · Mejor visualizado en 1024×768</div>';
        appMain.appendChild(portalFoot);
      }

      // 3. Barra de Estado 3D
      const statusSlot = document.getElementById('appStatusbar');
      if (statusSlot) {
        statusSlot.innerHTML =
          '<div class="xp-statusbar no-print">' +
          '  <div class="xp-status-panes">' +
          '    <span class="xp-status-pane grow" id="xpStatusSection">Listo · ' + SIMCRA.ui.esc(pageTitle) + '</span>' +
          '    <span class="xp-status-pane">Perfil: ' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + '</span>' +
          '    <span class="xp-status-pane">' + SIMCRA.ui.fmtNumber(snapshot.settings.poblacion_alumnos) + ' alumnos</span>' +
          '    <span class="xp-status-pane">Zona: Intranet Escolar</span>' +
          '  </div>' +
          '  <span class="xp-resize-grip" aria-hidden="true"></span>' +
          '</div>';
      }

      // 4. Barra de Tareas Windows XP Luna + Menú Inicio
      const footerSlot = document.getElementById('appFooter');
      if (footerSlot) {
        footerSlot.innerHTML =
          '<div class="xp-start-menu no-print" id="xpStartMenu" role="menu">' +
          '  <div class="xp-start-header">' +
          '    <div class="user-avatar">' + SIMCRA.ui.esc(getInitials(user.nombre)) + '</div>' +
          '    <div>' +
          '      <div class="xp-start-user-name">' + SIMCRA.ui.esc(user.nombre) + '</div>' +
          '      <div class="xp-start-user-role">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : user.rol) + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <div class="xp-start-body">' +
          '    <div class="xp-start-col-left">' + startLinksHtml + '</div>' +
          '    <div class="xp-start-col-right">' +
          '      <div class="xp-start-info-box"><strong>Gota-0 Retro XP</strong><br>' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</div>' +
          '      <div class="xp-start-info-box"><strong>Nivel Total:</strong> ' + hydro.pctTotal + '%<br><strong>Alertas:</strong> ' + alerts.length + '</div>' +
          '      <button type="button" class="xp-start-item" id="btnStartAlerts"><span>▸</span><span>Alertas [' + alerts.length + ']</span></button>' +
          '      <button type="button" class="xp-start-item" id="btnStartAbout"><span>▸</span><span>Acerca de Gota-0</span></button>' +
          '    </div>' +
          '  </div>' +
          '  <div class="xp-start-footer">' +
          '    <button type="button" class="xp-start-action" id="btnStartLogout">Cerrar sesión</button>' +
          '  </div>' +
          '</div>' +
          '<footer class="xp-taskbar no-print" role="contentinfo">' +
          '  <button type="button" class="xp-start-btn" id="btnXpStart" aria-expanded="false" aria-controls="xpStartMenu">' +
          '    <img src="../assets/logo-simcra.svg" alt="">' +
          '    <span>Inicio</span>' +
          '  </button>' +
          (quickLaunchHtml ? '  <div class="xp-quicklaunch">' + quickLaunchHtml + '</div>' : '') +
          '  <div class="xp-taskbar-tasks">' +
          '    <div class="xp-task-tab">' + SIMCRA.ui.esc(SIMCRA.config.APP_NAME) + ' - ' + SIMCRA.ui.esc(pageTitle) + '</div>' +
          '    <span class="xp-taskbar-meta">' + SIMCRA.ui.esc(SIMCRA.config.PLANTEL) + '</span>' +
          '  </div>' +
          '  <div class="xp-tray">' +
          '    <button type="button" class="xp-tray-btn" id="btnTrayAlerts" title="Alertas activas">[! ' + alerts.length + ']</button>' +
          '    <span class="xp-clock" id="xpTrayClock">' + formatClock() + '</span>' +
          '  </div>' +
          '</footer>';
      }

      // Eventos de grupos colapsables
      document.querySelectorAll('.xp-task-header').forEach(function (hdr) {
        hdr.addEventListener('click', function () {
          const grp = hdr.closest('.xp-task-group');
          if (!grp) return;
          const collapsed = grp.classList.toggle('collapsed');
          hdr.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        });
      });

      // Eventos de menú IE6
      function closeMenus() {
        document.querySelectorAll('.xp-menu-wrap.open').forEach(function (w) { w.classList.remove('open'); });
      }
      document.querySelectorAll('[data-xp-menu]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const wrap = btn.closest('.xp-menu-wrap');
          const wasOpen = wrap.classList.contains('open');
          closeMenus();
          if (!wasOpen) wrap.classList.add('open');
        });
      });

      function toggleFullscreen() {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(function () {});
        } else if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        }
      }

      function showAboutModal() {
        closeMenus();
        closeStartMenu();
        SIMCRA.ui.openModal({
          title: 'Acerca de Gota-0 · SIMCRA',
          bodyHtml: SIMCRA.ui.buildDetailBody(
            [
              { k: 'Aplicación', v: SIMCRA.config.APP_NAME + ' v' + SIMCRA.config.VERSION },
              { k: 'Plantel', v: SIMCRA.config.PLANTEL },
              { k: 'Módulo / Docente', v: SIMCRA.config.MODULO + ' · ' + SIMCRA.config.DOCENTE },
              { k: 'Sesión activa', v: user.nombre + ' (' + (roleCfg ? roleCfg.label : user.rol) + ')' },
              { k: 'Infraestructura', v: '2 Cisternas (85,000 L) + 8 Tinacos (9,600 L)' },
              { k: 'Base de datos', v: dbModeText }
            ],
            SIMCRA.config.APP_FULL_NAME + ' — Edición Retro Web 2000 / Windows XP Luna con secciones separadas y visualización de datos al primer vistazo.'
          )
        });
      }

      const sidebarEl = document.getElementById('sidebarNav');
      const backdropEl = document.getElementById('sidebarBackdrop');
      const toggleBtn = document.getElementById('btnMenuToggle');
      function closeMenuDrawer() {
        if (sidebarEl) sidebarEl.classList.remove('open');
        if (backdropEl) backdropEl.classList.remove('open');
      }
      if (toggleBtn) {
        toggleBtn.addEventListener('click', function () {
          if (sidebarEl) sidebarEl.classList.toggle('open');
          if (backdropEl) backdropEl.classList.toggle('open');
        });
      }
      if (backdropEl) backdropEl.addEventListener('click', closeMenuDrawer);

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
          closeMenus();
          const isOpen = startMenu.classList.toggle('open');
          startBtn.classList.toggle('open', isOpen);
          startBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
      }

      document.addEventListener('click', function (ev) {
        closeMenus();
        if (startMenu && startBtn && !startMenu.contains(ev.target) && !startBtn.contains(ev.target)) {
          closeStartMenu();
        }
      });

      const bindClick = function (id, fn) {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      bindClick('btnXpMin', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      bindClick('btnXpMax', toggleFullscreen);
      bindClick('menuFullscreen', function () { closeMenus(); toggleFullscreen(); });
      bindClick('btnXpClose', function () {
        if (confirm('¿Deseas cerrar tu sesión en Gota-0?')) SIMCRA.auth.logout();
      });
      bindClick('btnLogout', function () { SIMCRA.auth.logout(); });
      bindClick('btnStartLogout', function () { SIMCRA.auth.logout(); });
      bindClick('menuLogout', function () { SIMCRA.auth.logout(); });
      bindClick('menuPrint', function () { closeMenus(); window.print(); });
      bindClick('btnTbBack', function () { window.history.back(); });
      bindClick('btnTbRefresh', function () { window.location.reload(); });
      bindClick('menuRefresh', function () { window.location.reload(); });
      bindClick('btnXpGo', function () { window.location.reload(); });
      bindClick('btnTbAbout', showAboutModal);
      bindClick('menuAbout', showAboutModal);
      bindClick('btnStartAbout', showAboutModal);

      function openAlerts() {
        closeMenus();
        closeStartMenu();
        SIMCRA.layout.showAlertsModal(alerts);
      }
      bindClick('btnAlertsModal', openAlerts);
      bindClick('btnTrayAlerts', openAlerts);
      bindClick('btnStartAlerts', openAlerts);
      bindClick('menuAlerts', openAlerts);
      bindClick('retroMarqueeBtn', openAlerts);

      const clockEl = document.getElementById('xpTrayClock');
      if (clockEl) {
        setInterval(function () { clockEl.textContent = formatClock(); }, 15000);
      }

      // Sincronizar enlace activo del sidebar al cambiar de pestaña/hash
      function syncSidebarActive() {
        const curHash = (global.location.hash || '').replace(/^#/, '');
        document.querySelectorAll('.sidebar .nav-link').forEach(function (link) {
          const href = link.getAttribute('href') || '';
          const parts = href.split('#');
          const fileMatch = parts[0] === (pageKey + '.html');
          const hashPart = parts[1] || '';
          const active = fileMatch && (!hashPart || hashPart === curHash);
          link.classList.toggle('active', active);
        });
      }
      global.addEventListener('hashchange', syncSidebarActive);

      return { user: user, snapshot: snapshot, alerts: alerts };
    },

    showAlertsModal: function (alerts) {
      let bodyHtml = '';
      if (!alerts || !alerts.length) {
        bodyHtml =
          '<div class="alert-item eco">' +
          '  <div><div class="alert-item-title">Sin alertas activas</div>' +
          '  <div class="alert-item-desc">Todos los niveles de cisternas y consumos están dentro de los rangos normales.</div></div>' +
          '</div>';
      } else {
        bodyHtml = alerts.map(function (a) {
          return (
            '<div class="alert-item ' + SIMCRA.ui.esc(a.severity) + '">' +
            '  <div style="flex:1">' +
            '    <div class="xs fw-700 font-mono" style="text-transform:uppercase;">[' + SIMCRA.ui.esc(a.tipo) + ']</div>' +
            '    <div class="alert-item-title">' + SIMCRA.ui.esc(a.titulo) + '</div>' +
            '    <div class="alert-item-desc">' + SIMCRA.ui.esc(a.descripcion) + '</div>' +
            '  </div>' +
            '  <a class="btn btn-outline btn-sm" href="' + SIMCRA.ui.esc(a.link) + '">Ir →</a>' +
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
