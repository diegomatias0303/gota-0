# SIMCRA — Sistema Web para el Monitoreo, Control y Reducción del Consumo de Agua Escolar

**Plantel:** Centro de Bachillerato Tecnológico Industrial y de Servicios número 166 (CBTis 166)  
**Módulo:** Construye Aplicaciones WEB | **Docente:** Martha Cabrera Vázquez | **5° A y B**

Aplicación web desarrollada con **HTML5, CSS3 y JavaScript puro** (carpetas separadas `html/`, `css/`, `js/`), acompañada de un servidor **Node.js + Express + PostgreSQL** (`server/` y `sql/`) listo para desplegar en **Render** y administrarse desde **DBeaver**.

---

## Estructura de Carpetas

```text
SIMCRA/
├── index.html                    # Entrada principal
├── package.json                  # Dependencias Node.js (express, pg, dotenv)
├── render.yaml                   # Blueprint de Render (Web Service + PostgreSQL)
├── .env.example                  # Plantilla de variables de entorno local
├── assets/
│   └── logo-simcra.svg           # Logotipo vectorial institucional
├── html/                         # Pantallas HTML del sistema
│   ├── login.html                # RF-01 Inicio de sesión con roles
│   ├── dashboard.html            # Pantalla 1: Cuadro de mando general
│   ├── cisternas.html            # RF-03, RF-04, RF-12: Cisternas y niveles
│   ├── consumo.html              # Pantalla 2: RF-05, RF-06, RF-13..15 Consumo
│   ├── pipas.html                # RF-07, RF-08, HU-13: Pipas y gasto mensual
│   ├── fugas.html                # Pantalla 3: RF-09..11, CP-03 Reporte de fugas
│   ├── mantenimiento.html        # RF-19, HU-17: Acciones de mantenimiento
│   ├── metas-reportes.html       # RF-16..18, Evaluación Antes/Después y reportes
│   └── usuarios.html             # RF-02, RF-20: Usuarios, parámetros y bitácora
├── css/                          # Hojas de estilo separadas
│   ├── variables.css
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── charts.css
│   └── login.css
├── js/                           # Lógica modular de frontend
│   ├── runtime-env.js            # Auto-detección: localStorage offline vs PostgreSQL API en servidor
│   ├── config.js
│   ├── db/                       # schema.js, seed.js, repository.js
│   ├── services/                 # crypto.js, auth.js, alerts.js, metrics.js, charts.js
│   ├── ui/                       # components.js, layout.js
│   └── pages/                    # Controladores dedicados por pantalla
├── server/                       # Backend Express + PostgreSQL (para Render y local)
│   ├── db.js                     # Pool PostgreSQL con SSL automático e inicialización
│   ├── seedDb.js                 # Semilla inicial con contraseñas cifradas (scrypt)
│   └── index.js                  # API REST (/api/*) + servidor de archivos estáticos
└── sql/                          # Scripts SQL para PostgreSQL / DBeaver
    ├── 01_schema_postgres.sql    # Tablas, restricciones, índices y vistas analíticas
    ├── 02_seed_postgres.sql      # Datos semilla listos para insertar manualmente
    └── 03_consultas_dbeaver.sql  # Consultas listas para reportes en DBeaver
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

## Modo 1: Ejecutar Sin Base de Datos (Local rápido)

Puedes abrir `index.html` directamente en tu navegador (o correr `python -m http.server 8080`).  
`js/runtime-env.js` detecta que no hay servidor Express y usa `localStorage` automáticamente.

---

## Modo 2: Subir a Render con PostgreSQL (Recomendado)

### Paso 1: Subir el proyecto a GitHub
En una terminal dentro de `C:\Users\diego\SIMCRA`:
```powershell
git init
git add .
git commit -m "SIMCRA CBTis 166 listo para Render y PostgreSQL"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/simcra-cbtis166.git
git push -u origin main
```

### Paso 2: Desplegar en Render con 1 clic (Blueprint `render.yaml`)
1. Entra a [render.com](https://render.com) e inicia sesión con GitHub.
2. Haz clic en **New +** → **Blueprint**.
3. Selecciona tu repositorio `simcra-cbtis166`.
4. Render detectará automáticamente `render.yaml` y creará:
   - La base de datos PostgreSQL **`simcra-db`** (`simcra_cbtis166`).
   - El servicio web Node.js **`simcra-cbtis166`** con `DATABASE_URL` conectado automáticamente.
5. Haz clic en **Apply**. Al iniciar el servidor por primera vez, creará las 10 tablas, las 4 vistas y cargará los datos iniciales automáticamente.

> **Tip sobre el plan gratuito de Render:** Las bases PostgreSQL en plan Free de Render expiran a los 30 días. Si deseas una base PostgreSQL gratuita que dure todo el semestre sin vencer, crea una cuenta en [neon.tech](https://neon.tech) o [supabase.com](https://supabase.com), copia su `DATABASE_URL` y pégala en las **Environment Variables** del Web Service en Render. Funciona exactamente igual con este proyecto.

---

## Cómo Administrar la Base de Datos desde DBeaver

1. Abre **Render Dashboard** → entra a tu base de datos **`simcra-db`** → pestaña **Connect** → sección **External Connection**.
2. Copia estos datos:
   - **Hostname** (ej. `dpg-xxxxxx-a.oregon-postgres.render.com`)
   - **Port**: `5432`
   - **Database**: `simcra_cbtis166`
   - **Username**: `simcra_admin`
   - **Password**: *(copiar con el icono de ojo/copiar)*
3. Abre **DBeaver**:
   - Clic en **Nueva Conexión** (icono de enchufe `+`) → elige **PostgreSQL** → **Siguiente**.
   - En la pestaña **Main (Principal)** pega: `Host`, `Port (5432)`, `Database`, `Username` y `Password`.
   - **MUY IMPORTANTE:** Cambia a la pestaña **SSL**:
     - Marca la casilla **Use SSL**.
     - En **SSL mode** selecciona **`require`**.
   - Clic en **Test Connection (Probar conexión)** → debe aparecer *Connected*.
   - Clic en **Finalizar**.
4. Dentro de DBeaver, despliega:
   `simcra_cbtis166` → `Schemas` → `public` → `Tables` (verás las 10 tablas) y `Views` (verás las 4 vistas analíticas).
5. Puedes abrir `sql/03_consultas_dbeaver.sql` en DBeaver para ejecutar reportes SQL o clic derecho en `public` → **View Diagram** para ver el **Diagrama Entidad-Relación (ER)** generado automáticamente desde las llaves foráneas.

---

## Ejecutar Localmente con PostgreSQL en tu PC (Opcional)

1. Crea una base de datos `simcra_cbtis166` en tu PostgreSQL local.
2. Copia `.env.example` como `.env` y coloca tu `DATABASE_URL` local.
3. Ejecuta:
   ```powershell
   npm install
   npm start
   ```
4. Abre `http://localhost:3000`.
