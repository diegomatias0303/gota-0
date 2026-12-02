/* ==========================================================================
   SIMCRA - Configuración Global, Roles (RBAC) y Catálogos del Plantel
   ========================================================================== */

(function (global) {
  'use strict';

  const SIMCRA = (global.SIMCRA = global.SIMCRA || {});

  SIMCRA.config = {
    APP_NAME: 'Gota-0',
    APP_FULL_NAME: 'Sistema Web para el Monitoreo, Control y Reducción del Consumo de Agua Escolar',
    PLANTEL: 'CBTis No. 166',
    PLANTEL_FULL: 'Centro de Bachillerato Tecnológico Industrial y de Servicios número 166',
    MODULO: 'Construye Aplicaciones WEB',
    DOCENTE: 'Martha Cabrera Vázquez',
    VERSION: '2.0.0',

    /**
     * Modo de persistencia (detectado automáticamente mediante js/runtime-env.js):
     * - 'localStorage': Funciona localmente en el navegador sin servidor.
     * - 'api': Conecta al backend Express + PostgreSQL (npm start / Render).
     */
    DATA_SOURCE: (global.__SIMCRA_ENV__ && global.__SIMCRA_ENV__.DATA_SOURCE) || 'localStorage',
    API_BASE_URL: (global.__SIMCRA_ENV__ && global.__SIMCRA_ENV__.API_BASE_URL) || '/api',
    DB_LABEL: (global.__SIMCRA_ENV__ && global.__SIMCRA_ENV__.DB_LABEL) || 'Local (Listo para PostgreSQL)',

    STORAGE_KEY: 'gota0_cbtis166_db_v2',
    SESSION_KEY: 'simcra_cbtis166_session_v1',

    EDIFICIOS: ['Edificio A', 'Edificio B', 'Edificio C', 'Edificio D'],

    DEFAULT_SETTINGS: {
      poblacion_alumnos: 1200,
      alerta_nivel_critico: 25,       // % <= genera alerta crítica (RF-12)
      alerta_nivel_preventivo: 35,    // % <= genera alerta preventiva
      alerta_consumo_porcentaje: 25,  // % sobre el promedio esperado (RF-13)
      consumo_diario_esperado: 15500, // Litros/día de referencia
      periodo_linea_base: '2026-10',  // Periodo "Antes" (Sección 17)
      periodo_actual: '2026-11'       // Periodo "Después" (Sección 17)
    },

    ROLES: {
      administrador: {
        label: 'Administrador',
        badge: 'badge-danger',
        home: 'dashboard.html',
        pages: ['dashboard', 'cisternas', 'consumo', 'pipas', 'fugas', 'mantenimiento', 'metas-reportes', 'usuarios'],
        can: {
          manageUsers: true,
          manageCisterns: true,
          recordReadings: true,
          recordConsumption: true,
          managePipas: true,
          reportLeak: true,
          updateLeakStatus: true,
          manageMaintenance: true,
          manageGoals: true,
          exportReports: true,
          manageSettings: true
        }
      },
      direccion: {
        label: 'Dirección',
        badge: 'badge-primary',
        home: 'dashboard.html',
        pages: ['dashboard', 'cisternas', 'consumo', 'pipas', 'fugas', 'metas-reportes'],
        can: {
          manageUsers: false,
          manageCisterns: false,
          recordReadings: false,
          recordConsumption: false,
          managePipas: false,
          reportLeak: true,
          updateLeakStatus: false,
          manageMaintenance: false,
          manageGoals: true,
          exportReports: true,
          manageSettings: false
        }
      },
      administracion: {
        label: 'Administración',
        badge: 'badge-warning',
        home: 'pipas.html',
        pages: ['dashboard', 'consumo', 'pipas', 'metas-reportes'],
        can: {
          manageUsers: false,
          manageCisterns: false,
          recordReadings: false,
          recordConsumption: false,
          managePipas: true,
          reportLeak: false,
          updateLeakStatus: false,
          manageMaintenance: false,
          manageGoals: false,
          exportReports: true,
          manageSettings: false
        }
      },
      mantenimiento: {
        label: 'Mantenimiento',
        badge: 'badge-eco',
        home: 'cisternas.html',
        pages: ['dashboard', 'cisternas', 'consumo', 'fugas', 'mantenimiento'],
        can: {
          manageUsers: false,
          manageCisterns: true,
          recordReadings: true,
          recordConsumption: true,
          managePipas: false,
          reportLeak: true,
          updateLeakStatus: true,
          manageMaintenance: true,
          manageGoals: false,
          exportReports: false,
          manageSettings: false
        }
      },
      docente: {
        label: 'Docente',
        badge: 'badge-primary',
        home: 'dashboard.html',
        pages: ['dashboard', 'consumo', 'fugas', 'metas-reportes'],
        can: {
          manageUsers: false,
          manageCisterns: false,
          recordReadings: false,
          recordConsumption: false,
          managePipas: false,
          reportLeak: true,
          updateLeakStatus: false,
          manageMaintenance: false,
          manageGoals: false,
          exportReports: false,
          manageSettings: false
        }
      },
      alumno: {
        label: 'Alumno',
        badge: 'badge-neutral',
        home: 'fugas.html',
        pages: ['fugas', 'metas-reportes'],
        can: {
          manageUsers: false,
          manageCisterns: false,
          recordReadings: false,
          recordConsumption: false,
          managePipas: false,
          reportLeak: true,
          updateLeakStatus: false,
          manageMaintenance: false,
          manageGoals: false,
          exportReports: false,
          manageSettings: false
        }
      },
      ambiental: {
        label: 'Responsable Ambiental',
        badge: 'badge-eco',
        home: 'metas-reportes.html',
        pages: ['dashboard', 'consumo', 'fugas', 'metas-reportes'],
        can: {
          manageUsers: false,
          manageCisterns: false,
          recordReadings: false,
          recordConsumption: false,
          managePipas: false,
          reportLeak: true,
          updateLeakStatus: false,
          manageMaintenance: false,
          manageGoals: true,
          exportReports: true,
          manageSettings: false
        }
      }
    },

    UBICACIONES_CAMPUS: [
      'Edificio A - Sanitarios Hombres',
      'Edificio A - Sanitarios Mujeres',
      'Edificio A - Azotea (Tinacos A-1 / A-2)',
      'Edificio B - Sanitarios Planta Baja',
      'Edificio B - Sanitarios Planta Alta',
      'Edificio B - Azotea (Tinacos B-1 / B-2)',
      'Edificio C - Laboratorios',
      'Edificio C - Bebederos Centrales',
      'Edificio C - Azotea (Tinacos C-1 / C-2)',
      'Edificio D - Talleres Técnicos',
      'Edificio D - Área Verde y Jardines',
      'Edificio D - Azotea (Tinacos D-1 / D-2)',
      'Cisterna Principal (50k) · Bomba',
      'Cisterna Secundaria (35k) · Bomba'
    ],

    TIPOS_FUGA: [
      'Llave o válvula goteando',
      'Tubería rota o fisurada',
      'WC / Mingitorio con fuga continua',
      'Bebedero con fuga',
      'Desbordamiento de cisterna o tinaco',
      'Manguera o riego desperdiciando agua',
      'Otro tipo de desperdicio'
    ],

    RECOMENDACIONES_AHORRO: [
      {
        titulo: 'Cierre correcto de llaves en sanitarios y laboratorios',
        publico: 'Alumnos y Docentes',
        ahorroEstimado: 'Hasta 30 L/día por llave',
        descripcion: 'Verifica que las llaves queden completamente cerradas después de lavarte las manos y evita dejar correr el agua innecesariamente.'
      },
      {
        titulo: 'Reporte inmediato de fugas desde el celular',
        publico: 'Toda la comunidad',
        ahorroEstimado: 'Hasta 500 L/día por fuga atendida a tiempo',
        descripcion: 'Un sanitario con descarga continua puede desperdiciar cientos de litros en una sola jornada. Reporta cualquier fuga en menos de 1 minuto.'
      },
      {
        titulo: 'Riego de áreas verdes fuera de horario solar',
        publico: 'Mantenimiento',
        ahorroEstimado: '25% menos evaporación',
        descripcion: 'Realizar el riego antes de las 8:00 a.m. o después de las 6:00 p.m. reduce drásticamente la pérdida por evaporación.'
      },
      {
        titulo: 'Revisión preventiva de flotadores y válvulas',
        publico: 'Mantenimiento',
        ahorroEstimado: 'Previene desbordamientos de cisternas',
        descripcion: 'Inspeccionar semanalmente flotadores de cisternas, tinacos y cajas de sanitarios evita desperdicios silenciosos.'
      },
      {
        titulo: 'Uso de cubetas en limpieza de pisos y talleres',
        publico: 'Intendencia y Talleres',
        ahorroEstimado: 'Hasta 60% de ahorro frente a manguera',
        descripcion: 'Sustituir el lavado con manguera directa por cubetas y trapeadores en explanadas, pasillos y talleres.'
      },
      {
        titulo: 'Instalación progresiva de aireadores y llaves ahorradoras',
        publico: 'Dirección y Administración',
        ahorroEstimado: '30% a 40% en lavabos',
        descripcion: 'Priorizar los sanitarios de mayor demanda (Edificios A y B) con dispositivos economizadores de bajo costo.'
      }
    ]
  };
})(window);
