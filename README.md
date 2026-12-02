# Gota-0 (SIMCRA) — Sistema Web para el Monitoreo, Control y Reducción del Consumo de Agua Escolar

**Plantel:** Centro de Bachillerato Tecnológico Industrial y de Servicios número 166 (CBTis 166)  
**Módulo:** Construye Aplicaciones WEB | **Docente:** Prof. Martha Cabrera Vázquez | **5° A y B**  
**Edición:** `v2.0` — **Estética Retro Web 2000 / Windows XP Luna (IE6)**

Aplicación web desarrollada con **HTML5, CSS3 y JavaScript puro** (carpetas separadas `html/`, `css/`, `js/`), acompañada de un servidor seguro **Node.js + Express + PostgreSQL** (`server/` y `sql/`) listo para desplegar en **Render** y administrarse desde **DBeaver**.

---

## Novedades de Gota-0 v2.0 (Edición Retro Web 2000 / Windows XP)

- **Estética Auténtica de Portal Web 2000s + Windows XP Luna / IE 6:** Ventana clásica con barra de menú, globo *throbber*, barra de dirección (`intranet.cbtis166.edu.mx`), banner con *scanlines*, contador LCD de visitas, marquesina de alertas en vivo, biseles 3D (`outset`/`inset`), botones web 88×31, gráficas estilo Excel 2000 y barra de tareas Windows XP con Menú Inicio.
- **Secciones Estrictamente Separadas:** Los reportes activos nunca se mezclan con los historiales ni con los formularios de captura. El menú lateral separa **Monitoreo Vivo**, **Reportes y Captura**, **Historiales Separados** y **Sistema y Metas**, y cada pantalla divide sus vistas mediante pestañas clásicas XP (ej. en Fugas: `+ Reportar Fuga`, `Reportes Activos`, `Historial Atendidas` y `Zonas (%)`).
- **Dato / Porcentaje al Primer Vistazo (Divulgación Progresiva):** Las fichas KPI, cisternas, tinacos, alertas, metas, buenas prácticas y tablas ocultan los muros de texto iniciales y muestran únicamente el dato o porcentaje clave; al abrir cualquier elemento se despliega una **Ventana de Diálogo Windows XP** con el expediente completo.
- **Reporte Integral en PDF con Capturas:** Incluye el documento unificado de investigación, declaración y documentación técnica en [`docs/Gota-0_Investigacion_Declaracion_y_Documentacion.pdf`](docs/Gota-0_Investigacion_Declaracion_y_Documentacion.pdf).

---

## Estructura de Carpetas

```text
SIMCRA/ (Repositorio: github.com/diegomatias0303/gota-0)
├── index.html                    # Entrada principal con redirección por rol
├── package.json                  # Dependencias Node.js (express, pg, dotenv)
├── render.yaml                   # Blueprint de Render (Web Service + PostgreSQL)
├── .env.example                  # Plantilla de variables de entorno local
├── assets/
│   └── logo-simcra.svg           # Logotipo vectorial institucional
├── docs/
│   ├── Gota-0_Investigacion_Declaracion_y_Documentacion.pdf
│   └── capturas/                 # 13 capturas verificadas de la interfaz v2.0
├── html/                         # 9 pantallas con secciones separadas por pestañas
│   ├── login.html                # RF-01 Pantalla Bienvenida Windows XP
│   ├── dashboard.html            # Mapa, Indicadores (%), Gráficas, Fugas, Metas, Arquitectura
│   ├── cisternas.html            # Resumen, Cisternas, Tinacos, +Lectura, +Depósito, Hist. Lecturas
│   ├── consumo.html              # Indicadores (%), Gráfica, +Registrar, Historial Consumos
│   ├── pipas.html                # Indicadores ($), Gráfica, +Registrar, Historial Pipas
│   ├── fugas.html                # +Reportar, Reportes Activos, Historial Atendidas, Zonas (%)
│   ├── mantenimiento.html        # Resumen (%), +Nueva Acción, Historial Mantenimiento
│   ├── metas-reportes.html       # Indicadores, Reporte Antes/Después, Metas, +Meta, Prácticas
│   └── usuarios.html             # Usuarios, +Nuevo, Parámetros, Respaldos, Bitácora
├── css/                          # Sistema de diseño Retro Web 2000 / Windows XP Luna
├── js/                           # runtime-env, config, db/, services/, ui/, pages/
├── server/                       # Backend Express + PostgreSQL con cookies HttpOnly y RBAC
└── sql/                          # 01_schema_postgres.sql, 02_seed_postgres.sql, 03_consultas_dbeaver.sql
```

---

## Cuentas de Prueba (Contraseña para todas: `simcra123`)

| Rol | Correo | Acceso principal |
| --- | --- | --- |
| **Administrador** | `admin@cbtis166.edu.mx` | Acceso total, usuarios, parámetros, respaldos y bitácora |
| **Dirección** | `direccion@cbtis166.edu.mx` | Dashboard, gráficas, comparativas, L/alumno y reportes |
| **Administración** | `administracion@cbtis166.edu.mx` | Control de pipas, proveedores, gasto mensual y reportes |
| **Mantenimiento** | `mantenimiento@cbtis166.edu.mx` | Cisternas, niveles, consumo diario, fugas y mantenimiento |
| **Docente** | `docente@cbtis166.edu.mx` | Consulta de indicadores, reporte de fugas y recomendaciones |
| **Alumno** | `alumno@cbtis166.edu.mx` | Reporte rápido de fugas desde celular y recomendaciones |
| **Resp. Ambiental** | `ambiental@cbtis166.edu.mx` | Metas de reducción, indicadores ambientales e impacto |

---

## Ejecución Local y Despliegue en Render + PostgreSQL

1. **Modo local rápido (sin BD):** Abre `index.html` o ejecuta un servidor estático; `js/runtime-env.js` activa `localStorage` automáticamente.
2. **Modo producción (Render + PostgreSQL):** Usa el Blueprint `render.yaml` en [render.com](https://render.com) para aprovisionar el servicio web Node.js y la base `simcra_cbtis166` (10 tablas y 4 vistas analíticas) administrable desde **DBeaver** con `Use SSL → require`.
3. **Ejecución local con PostgreSQL:** Copia `.env.example` a `.env`, configura `DATABASE_URL` y `SESSION_SECRET`, y ejecuta `npm install && npm start`.
