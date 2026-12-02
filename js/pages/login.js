/* ==========================================================================
   Gota-0 - Controlador de Inicio de Sesión (RF-01 · Pantalla Bienvenida XP)
   ========================================================================== */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    SIMCRA.repo.init();

    // Verificar sesión activa real (en modo API valida la cookie HttpOnly)
    const current = await SIMCRA.auth.verifySession();
    if (current) {
      window.location.href = SIMCRA.auth.getHomeForUser(current);
      return;
    }

    const demoRoles = [
      { role: 'Administrador', mail: 'admin@cbtis166.edu.mx', icon: '🛡️', tone: 't-red' },
      { role: 'Dirección', mail: 'direccion@cbtis166.edu.mx', icon: '🏛️', tone: 't-blue' },
      { role: 'Administración', mail: 'administracion@cbtis166.edu.mx', icon: '💼', tone: 't-gold' },
      { role: 'Mantenimiento', mail: 'mantenimiento@cbtis166.edu.mx', icon: '🔧', tone: 't-green' },
      { role: 'Docente', mail: 'docente@cbtis166.edu.mx', icon: '📚', tone: 't-indigo' },
      { role: 'Alumno', mail: 'alumno@cbtis166.edu.mx', icon: '🎓', tone: 't-teal' },
      { role: 'Resp. Ambiental', mail: 'ambiental@cbtis166.edu.mx', icon: '🌿', tone: 't-green' }
    ];

    const grid = document.getElementById('demoAccountsGrid');
    const correoInput = document.getElementById('correo');
    const passInput = document.getElementById('contrasena');
    const errorBox = document.getElementById('loginError');
    const errorText = document.getElementById('loginErrorText');
    const form = document.getElementById('loginForm');

    // Pestañas del modo de acceso (Seleccionar cuenta vs Correo y contraseña)
    const modeTabs = document.querySelectorAll('[data-login-tab]');
    const modePanels = document.querySelectorAll('[data-login-panel]');
    modeTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        const target = tab.getAttribute('data-login-tab');
        modeTabs.forEach(function (t) {
          const act = t === tab;
          t.classList.toggle('active', act);
          t.setAttribute('aria-selected', act ? 'true' : 'false');
        });
        modePanels.forEach(function (p) {
          p.classList.toggle('active', p.getAttribute('data-login-panel') === target);
        });
        errorBox.classList.add('hidden');
        if (target === 'manual') correoInput.focus();
      });
    });

    grid.innerHTML = demoRoles.map(function (d) {
      return (
        '<button type="button" class="demo-btn" data-mail="' + SIMCRA.ui.esc(d.mail) + '">' +
        '  <span class="demo-tile-icon ' + d.tone + '">' + d.icon + '</span>' +
        '  <span class="demo-btn-text">' +
        '    <span class="demo-btn-role">' + SIMCRA.ui.esc(d.role) + '</span>' +
        '    <span class="demo-btn-mail">' + SIMCRA.ui.esc(d.mail) + '</span>' +
        '  </span>' +
        '</button>'
      );
    }).join('');

    grid.addEventListener('click', async function (ev) {
      const btn = ev.target.closest('.demo-btn');
      if (!btn) return;
      correoInput.value = btn.getAttribute('data-mail');
      passInput.value = 'simcra123';
      errorBox.classList.add('hidden');
      try {
        const user = await SIMCRA.auth.login(correoInput.value, passInput.value);
        window.location.href = SIMCRA.auth.getHomeForUser(user);
      } catch (err) {
        errorText.textContent = err.message || 'Error al iniciar sesión.';
        errorBox.classList.remove('hidden');
      }
    });

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      errorBox.classList.add('hidden');
      try {
        const user = await SIMCRA.auth.login(correoInput.value, passInput.value);
        window.location.href = SIMCRA.auth.getHomeForUser(user);
      } catch (err) {
        errorText.textContent = err.message || 'Error al iniciar sesión.';
        errorBox.classList.remove('hidden');
      }
    });
  });
})();
