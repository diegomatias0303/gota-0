/* ==========================================================================
   SIMCRA - Controlador de Usuarios, Configuración, Respaldos y Bitácora
   RF-02, RF-20, HU-01 y RNF Seguridad / Protección / Respaldo
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  async function refresh() {
    snapshot = await SIMCRA.repo.getAllSnapshot();

    // Cargar parámetros
    const s = snapshot.settings;
    document.getElementById('cfgAlumnos').value = s.poblacion_alumnos;
    document.getElementById('cfgEsperado').value = s.consumo_diario_esperado;
    document.getElementById('cfgCritico').value = s.alerta_nivel_critico;
    document.getElementById('cfgPreventivo').value = s.alerta_nivel_preventivo;
    document.getElementById('cfgConsumoPct').value = s.alerta_consumo_porcentaje;
    document.getElementById('cfgPeriodoBase').value = s.periodo_linea_base;
    document.getElementById('cfgPeriodoActual').value = s.periodo_actual;

    // Tabla usuarios
    const usersBody = document.getElementById('usersTableBody');
    usersBody.innerHTML = (snapshot.usuarios || []).map(function (u) {
      const roleCfg = SIMCRA.config.ROLES[u.rol];
      const isSelf = Number(u.id_usuario) === Number(currentUser.id_usuario);
      return (
        '<tr>' +
        '  <td class="font-mono">#' + u.id_usuario + '</td>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(u.nombre) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(u.correo) + '</td>' +
        '  <td><span class="badge ' + (roleCfg ? roleCfg.badge : 'badge-neutral') + '">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : u.rol) + '</span></td>' +
        '  <td><span class="xs font-mono text-eco">SHA-256 ✓</span></td>' +
        '  <td><span class="badge ' + (u.estado === 'Activo' ? 'badge-eco' : 'badge-danger') + '">' + SIMCRA.ui.esc(u.estado) + '</span></td>' +
        '  <td class="no-print">' +
             (isSelf
               ? '<span class="xs text-muted">Sesión actual</span>'
               : '<button type="button" class="btn btn-outline btn-sm" data-toggle-user="' + u.id_usuario + '">' + (u.estado === 'Activo' ? 'Desactivar' : 'Activar') + '</button>') +
        '  </td>' +
        '</tr>'
      );
    }).join('');

    // Tabla bitácora (RF-20)
    const logs = (snapshot.bitacora || []).slice().sort(function (a, b) {
      return Number(b.id_bitacora) - Number(a.id_bitacora);
    });
    document.getElementById('auditCountBadge').textContent = logs.length + ' eventos';

    document.getElementById('auditTableBody').innerHTML = logs.slice(0, 60).map(function (l) {
      const actionTone = l.accion === 'ELIMINAR' ? 'badge-danger' : (l.accion === 'CREAR' ? 'badge-eco' : 'badge-primary');
      return (
        '<tr>' +
        '  <td class="small tabular-nums">' + SIMCRA.ui.fmtDateTime(l.fecha) + '</td>' +
        '  <td class="fw-600">' + SIMCRA.ui.esc(l.usuario) + '</td>' +
        '  <td class="small text-muted">' + SIMCRA.ui.esc(l.rol) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(l.modulo) + '</td>' +
        '  <td><span class="badge ' + actionTone + '">' + SIMCRA.ui.esc(l.accion) + '</span></td>' +
        '  <td class="small">' + SIMCRA.ui.esc(l.detalle) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'usuarios',
      title: 'Usuarios y Bitácora',
      subtitle: 'Control de accesos por rol, respaldos y auditoría del sistema'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    // Crear usuario (HU-01)
    document.getElementById('userForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const nombre = document.getElementById('usrNombre').value.trim();
        const correo = document.getElementById('usrCorreo').value.trim().toLowerCase();
        const rol = document.getElementById('usrRol').value;
        const pass = document.getElementById('usrPassword').value;

        if (pass.length < 6) {
          throw new Error('La contraseña debe tener al menos 6 caracteres.');
        }

        const exists = (snapshot.usuarios || []).some(function (u) {
          return String(u.correo).toLowerCase() === correo;
        });
        if (exists) {
          throw new Error('Ya existe un usuario registrado con ese correo.');
        }

        await SIMCRA.repo.create('usuarios', {
          nombre: nombre,
          correo: correo,
          contrasena: SIMCRA.repo.isApiMode() ? pass : SIMCRA.crypto.hashPassword(pass),
          rol: rol,
          estado: 'Activo'
        }, {
          modulo: 'Usuarios',
          detalle: 'Usuario creado: ' + nombre + ' (' + correo + ') con rol ' + rol + '.'
        });

        ev.target.reset();
        await refresh();
        SIMCRA.ui.toast('Usuario "' + nombre + '" registrado con contraseña cifrada.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Activar / desactivar usuario
    document.getElementById('usersTableBody').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-toggle-user]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-toggle-user'));
      const user = snapshot.usuarios.find(function (u) { return Number(u.id_usuario) === id; });
      if (!user) return;
      const nextEstado = user.estado === 'Activo' ? 'Inactivo' : 'Activo';
      await SIMCRA.repo.update('usuarios', id, { estado: nextEstado }, {
        modulo: 'Usuarios',
        detalle: 'Cuenta ' + user.correo + ' cambiada a estado ' + nextEstado + '.'
      });
      await refresh();
      SIMCRA.ui.toast('Estado de ' + user.nombre + ' actualizado a ' + nextEstado + '.', 'info');
    });

    // Guardar configuración
    document.getElementById('settingsForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        await SIMCRA.repo.saveSettings({
          poblacion_alumnos: Number(document.getElementById('cfgAlumnos').value),
          consumo_diario_esperado: Number(document.getElementById('cfgEsperado').value),
          alerta_nivel_critico: Number(document.getElementById('cfgCritico').value),
          alerta_nivel_preventivo: Number(document.getElementById('cfgPreventivo').value),
          alerta_consumo_porcentaje: Number(document.getElementById('cfgConsumoPct').value),
          periodo_linea_base: document.getElementById('cfgPeriodoBase').value,
          periodo_actual: document.getElementById('cfgPeriodoActual').value
        });
        await refresh();
        SIMCRA.ui.toast('Parámetros del plantel guardados correctamente.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Exportar respaldo JSON (RNF Respaldo)
    document.getElementById('btnExportBackup').addEventListener('click', async function () {
      try {
        const data = await SIMCRA.repo.exportBackup();
        SIMCRA.ui.downloadJSON('Gota-0_Respaldo_' + SIMCRA.ui.todayISO() + '.json', data);
        SIMCRA.ui.toast('Respaldo JSON descargado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    // Restaurar respaldo JSON
    document.getElementById('inputRestoreBackup').addEventListener('change', function (ev) {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async function (e) {
        try {
          const parsed = JSON.parse(e.target.result);
          await SIMCRA.repo.importBackup(parsed);
          await refresh();
          SIMCRA.ui.toast('Respaldo restaurado correctamente.', 'success');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      };
      reader.readAsText(file);
      ev.target.value = '';
    });

    // Restablecer datos demo
    document.getElementById('btnResetDemo').addEventListener('click', async function () {
      if (!confirm('¿Restablecer todos los registros a los datos iniciales de demostración del CBTis 166?')) return;
      try {
        await SIMCRA.repo.resetDemo();
        await refresh();
        SIMCRA.ui.toast('Datos iniciales de demostración restablecidos.', 'info');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    await refresh();
  });
})();
