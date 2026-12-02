/* ==========================================================================
   Gota-0 - Administración, Parámetros, Respaldos y Bitácora (Separados)
   ========================================================================== */

(function () {
  'use strict';

  let snapshot = null;
  let currentUser = null;

  async function refresh(preloadedSnapshot) {
    snapshot = preloadedSnapshot || (await SIMCRA.repo.getAllSnapshot());
    const hashLabel = SIMCRA.repo.isApiMode() ? 'scrypt (PostgreSQL)' : 'SHA-256 (Local)';

    const s = snapshot.settings;
    document.getElementById('cfgAlumnos').value = s.poblacion_alumnos;
    document.getElementById('cfgEsperado').value = s.consumo_diario_esperado;
    document.getElementById('cfgCritico').value = s.alerta_nivel_critico;
    document.getElementById('cfgPreventivo').value = s.alerta_nivel_preventivo;
    document.getElementById('cfgConsumoPct').value = s.alerta_consumo_porcentaje;
    document.getElementById('cfgPeriodoBase').value = s.periodo_linea_base;
    document.getElementById('cfgPeriodoActual').value = s.periodo_actual;

    const usuarios = snapshot.usuarios || [];
    document.getElementById('tabBadgeUsuarios').textContent = String(usuarios.length);

    document.getElementById('usersTableBody').innerHTML = usuarios.map(function (u) {
      const roleCfg = SIMCRA.config.ROLES[u.rol];
      const isSelf = Number(u.id_usuario) === Number(currentUser.id_usuario);
      const key = 'user_detail_' + u.id_usuario;
      SIMCRA.ui.registerDetail(key, {
        title: 'Usuario #' + u.id_usuario + ' · ' + u.nombre,
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Nombre', v: u.nombre },
            { k: 'Correo', v: u.correo },
            { k: 'Rol asignado', v: roleCfg ? roleCfg.label : u.rol },
            { k: 'Estado', v: u.estado },
            { k: 'Cifrado contraseña', v: hashLabel },
            { k: 'Módulos permitidos', v: roleCfg ? String(roleCfg.pages.length) + ' pantallas' : '—' }
          ],
          'Cuenta institucional controlada mediante RBAC (RF-01 / RF-02).'
        )
      });

      return (
        '<tr class="clickable-row" data-detail-key="' + key + '">' +
        '  <td class="font-mono">#' + u.id_usuario + '</td>' +
        '  <td class="fw-700">' + SIMCRA.ui.esc(u.nombre) + '</td>' +
        '  <td><span class="badge ' + (roleCfg ? roleCfg.badge : 'badge-neutral') + '">' + SIMCRA.ui.esc(roleCfg ? roleCfg.label : u.rol) + '</span></td>' +
        '  <td><span class="badge ' + (u.estado === 'Activo' ? 'badge-eco' : 'badge-danger') + '">' + SIMCRA.ui.esc(u.estado) + '</span></td>' +
        '  <td class="no-print">' +
             (isSelf
               ? '<span class="xs text-muted">Actual</span>'
               : '<button type="button" class="btn btn-outline btn-sm" data-stop-detail="1" data-toggle-user="' + u.id_usuario + '">' + (u.estado === 'Activo' ? 'Desactivar' : 'Activar') + '</button>') +
        '  </td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-key="' + key + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');

    const logs = (snapshot.bitacora || []).slice().sort(function (a, b) {
      return Number(b.id_bitacora) - Number(a.id_bitacora);
    });
    document.getElementById('auditCountBadge').textContent = String(logs.length);

    document.getElementById('auditTableBody').innerHTML = logs.slice(0, 80).map(function (l) {
      const actionTone = l.accion === 'ELIMINAR' ? 'badge-danger' : (l.accion === 'CREAR' ? 'badge-eco' : 'badge-primary');
      const key = 'audit_detail_' + l.id_bitacora;
      SIMCRA.ui.registerDetail(key, {
        title: 'Auditoría #' + l.id_bitacora + ' · ' + l.accion,
        bodyHtml: SIMCRA.ui.buildDetailBody(
          [
            { k: 'Fecha y hora', v: SIMCRA.ui.fmtDateTime(l.fecha) },
            { k: 'Usuario', v: l.usuario },
            { k: 'Rol', v: l.rol },
            { k: 'Módulo / Acción', v: l.modulo + ' · ' + l.accion }
          ],
          l.detalle
        )
      });

      return (
        '<tr class="clickable-row" data-detail-key="' + key + '">' +
        '  <td class="font-mono">' + SIMCRA.ui.fmtDateTime(l.fecha) + '</td>' +
        '  <td class="fw-700">' + SIMCRA.ui.esc(l.usuario) + '</td>' +
        '  <td>' + SIMCRA.ui.esc(l.modulo) + '</td>' +
        '  <td><span class="badge ' + actionTone + '">' + SIMCRA.ui.esc(l.accion) + '</span></td>' +
        '  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-key="' + key + '">Abrir</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    const ctx = await SIMCRA.layout.mount({
      pageKey: 'usuarios',
      title: 'Usuarios y Bitácora',
      subtitle: 'Secciones separadas para directorio de cuentas, alta de usuarios, parámetros, respaldos y bitácora.'
    });
    if (!ctx) return;

    currentUser = ctx.user;
    snapshot = ctx.snapshot;

    SIMCRA.ui.initTabs('usuariosTabs', { defaultTab: 'directorio' });

    document.getElementById('userForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      try {
        const nombre = document.getElementById('usrNombre').value.trim();
        const correo = document.getElementById('usrCorreo').value.trim().toLowerCase();
        const rol = document.getElementById('usrRol').value;
        const pass = document.getElementById('usrPassword').value;

        if (pass.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
        const exists = (snapshot.usuarios || []).some(function (u) {
          return String(u.correo).toLowerCase() === correo;
        });
        if (exists) throw new Error('Ya existe un usuario con ese correo.');

        await SIMCRA.repo.create('usuarios', {
          nombre: nombre,
          correo: correo,
          contrasena: SIMCRA.repo.isApiMode() ? pass : SIMCRA.crypto.hashPassword(pass),
          rol: rol,
          estado: 'Activo'
        }, {
          modulo: 'Usuarios',
          detalle: 'Usuario creado: ' + nombre + ' (' + correo + ') rol ' + rol + '.'
        });

        ev.target.reset();
        await refresh();
        SIMCRA.ui.toast('Usuario "' + nombre + '" registrado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('usersTableBody').addEventListener('click', async function (ev) {
      const btn = ev.target.closest('[data-toggle-user]');
      if (!btn) return;
      ev.stopPropagation();
      try {
        const id = Number(btn.getAttribute('data-toggle-user'));
        const user = snapshot.usuarios.find(function (u) { return Number(u.id_usuario) === id; });
        if (!user) return;
        const nextEstado = user.estado === 'Activo' ? 'Inactivo' : 'Activo';
        await SIMCRA.repo.update('usuarios', id, { estado: nextEstado }, {
          modulo: 'Usuarios',
          detalle: 'Cuenta ' + user.correo + ' cambiada a ' + nextEstado + '.'
        });
        await refresh();
        SIMCRA.ui.toast('Estado de ' + user.nombre + ': ' + nextEstado + '.', 'info');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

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
        SIMCRA.ui.toast('Parámetros guardados.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('btnExportBackup').addEventListener('click', async function () {
      try {
        const data = await SIMCRA.repo.exportBackup();
        SIMCRA.ui.downloadJSON('Gota-0_Respaldo_' + SIMCRA.ui.todayISO() + '.json', data);
        SIMCRA.ui.toast('Respaldo JSON descargado.', 'success');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    document.getElementById('inputRestoreBackup').addEventListener('change', function (ev) {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async function (e) {
        try {
          const parsed = JSON.parse(e.target.result);
          await SIMCRA.repo.importBackup(parsed);
          await refresh();
          SIMCRA.ui.toast('Respaldo restaurado.', 'success');
        } catch (err) {
          SIMCRA.ui.toast(err.message, 'error');
        }
      };
      reader.readAsText(file);
      ev.target.value = '';
    });

    document.getElementById('btnResetDemo').addEventListener('click', async function () {
      if (!confirm('¿Restablecer todos los registros a los datos demo del CBTis 166?')) return;
      try {
        await SIMCRA.repo.resetDemo();
        await refresh();
        SIMCRA.ui.toast('Datos demo restablecidos.', 'info');
      } catch (err) {
        SIMCRA.ui.toast(err.message, 'error');
      }
    });

    await refresh(ctx.snapshot);
  });
})();
