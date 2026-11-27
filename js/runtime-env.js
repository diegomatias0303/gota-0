/* ==========================================================================
   SIMCRA - Detección de Entorno en Tiempo de Ejecución
   - Si se abre localmente sin servidor (file:// o http.server), usa localStorage.
   - Si corre bajo Node/Express (npm start o Render), el servidor intercepta
     esta ruta y activa automáticamente el modo PostgreSQL (/api).
   ========================================================================== */

window.__SIMCRA_ENV__ = {
  DATA_SOURCE: 'localStorage',
  API_BASE_URL: '/api',
  DB_LABEL: 'Local (Listo para PostgreSQL)'
};
