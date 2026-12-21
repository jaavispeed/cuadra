# Cuadra — Gestor de Presupuesto Mensual Fijo

**Cuadra** es una aplicación web de finanzas personales enfocada en la **planificación del presupuesto mensual fijo en pesos chilenos (CLP)**. Está diseñada para responder de forma rápida y sin ruido visual a una pregunta simple: *¿cuánto dinero libre me queda este mes?*

A diferencia de planillas complejas o aplicaciones conectadas a bancos, **Cuadra funciona 100% de manera local en el navegador**, permitiendo organizar ingresos, gastos fijos, ahorro e inversión, simular escenarios al instante y proyectar el crecimiento del ahorro sin fricción ni ansiedad financiera.

---

## ¿Para qué sirve?

- **Controlar el saldo disponible del mes:** Visualiza de un vistazo lo que entra, lo que sale en compromisos fijos, lo que se aparta para ahorro/inversión y el dinero libre resultante.
- **Simular escenarios sin perder datos:** Activa o pausa categorías individuales con un interruptor para ver al instante cómo cambia tu disponible mensual.
- **Gestionar múltiples perfiles o billeteras:** Crea billeteras independientes (por ejemplo, para distintas personas del hogar o presupuestos separados) y cambia entre ellas desde la cabecera.
- **Planificar ahorro y patrimonio:** Registra categorías de ahorro o inversión fija, cuentas de ahorro con tasa anual opcional y proyecciones a 6, 12 y 24 meses (o plazos personalizados).
- **Respaldar y compartir resultados:** Exporta un reporte visual del mes en **PDF** o guarda/restaura toda tu información mediante archivos **JSON**.

---

## Funcionalidades principales

### 1. Dashboard (Billetera mensual)
- Tarjeta principal tipo *wallet* con el **dinero disponible al mes**, totales de ganancias y gastos, y barra de proporción entre gastos, ahorro y margen libre.
- **Modo privacidad** para ocultar o mostrar los montos en pantalla.
- **Gráfico de distribución** interactivo (anillo SVG) para inspeccionar en qué se reparten los gastos o las ganancias.
- **Tarjetas de proyecciones de ahorro** configurables.
- **Exportación a PDF** del resumen mensual del perfil activo.

### 2. Categorías y ahorro
- Administración de categorías de **suma** (sueldo fijo, ingresos adicionales) y **resta** (vivienda/arriendo, servicios básicos, alimentación, transporte, suscripciones, ahorro fijo, inversión mensual, entre otros), con plantillas sugeridas y colores personalizables.
- Filtros por tipo, búsqueda e interruptores para activar o pausar categorías.
- Registro de **cuentas de ahorro / patrimonio** con cálculo de interés mensual estimado según tasa anual.

### 3. Resumen financiero
- Vista consolidada del perfil activo con mapa de ganancias, desglose de ingresos, ahorro fijo, gastos reales, patrimonio acumulado y resumen de proyecciones.

### 4. Ajustes, apariencia y privacidad local
- **Persistencia local:** Todos los datos se almacenan en `localStorage` (`cuadra-presupuesto-mensual-v1`), sin servidores ni cuentas externas.
- **Tema adaptable:** Soporte para modo **Claro**, **Oscuro** o **Sistema**.
- **Respaldo portátil:** Exportación e importación completa del estado en formato `.json`.

---

## Tecnologías utilizadas

- **Angular 22** (Standalone Components, Signals y control de flujo nativo `@if` / `@for` / `@let`)
- **TypeScript 6**
- **Tailwind CSS v4**
- **RxJS**
- **jsPDF** (generación de reportes PDF en el cliente)
- **Vitest** + **jsdom** (pruebas unitarias)

---

## Estructura del proyecto

```text
src/
└── app/
    ├── features/
    │   ├── dashboard/      # Vista principal tipo billetera, gráfico y proyecciones
    │   ├── categorias/     # Gestión de categorías mensuales y cuentas de ahorro
    │   └── resumen/        # Resumen financiero consolidado por perfil
    ├── models/             # Interfaces y tipos del dominio (presupuesto.model.ts)
    ├── services/           # Estado global y localStorage, exportación PDF, tema y notificaciones
    └── shared/             # Componentes reutilizables (modales, gráficos, pipes, utilidades)
```

---

## Primeros pasos

### Requisitos previos
- **Node.js** (versión LTS recomendada)
- **npm** (el proyecto declara `npm@12.2.2` en `package.json`)

### Instalación
```bash
npm install
```

### Servidor de desarrollo
```bash
npm start
```
Luego abre `http://localhost:4200/` en tu navegador. La aplicación se recargará automáticamente al modificar archivos fuente.

### Compilación para producción
```bash
npm run build
```
Los archivos compilados se generarán en el directorio `dist/`.

### Ejecutar pruebas unitarias
```bash
npm test
```
Las pruebas se ejecutan mediante Angular CLI con **Vitest**.
