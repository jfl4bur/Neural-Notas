# Neural Notes 3D

Neural Notes 3D es una aplicación web para crear y visualizar notas en un entorno 3D interactivo, permitiendo a los usuarios conectar ideas de una manera espacial.

## Tech Stack

*   **Frontend:** HTML, CSS, JavaScript, Three.js, Vite
*   **Backend:** Node.js, Express, SQLite

## Estructura del Proyecto

-   `/frontend`: Contiene todo el código del cliente (UI).
-   `/backend`: Contiene el servidor, la API y la base de datos.

## Cómo Ejecutar el Proyecto Localmente

Para ejecutar el proyecto, necesitarás tener [Node.js](https://nodejs.org/) instalado.

### Backend

1.  Navega a la carpeta `backend`:
    ```bash
    cd backend
    ```
2.  Instala las dependencias (asumiendo que las dependencias del backend están listadas en el `package.json` de la raíz):
    ```bash
    npm install
    ```
3.  Inicia el servidor:
    ```bash
    npm start
    ```
    El servidor se ejecutará en `http://localhost:3000` (o el puerto configurado).

### Frontend

1.  Abre otra terminal y navega a la carpeta `frontend`:
    ```bash
    cd frontend
    ```
2.  Instala las dependencias:
    ```bash
    npm install
    ```
3.  Inicia el servidor de desarrollo de Vite:
    ```bash
    npm run dev
    ```
    La aplicación estará disponible en `http://localhost:5173` (o el puerto que Vite asigne).

---

## Estrategia de Despliegue y Evolución

Esta aplicación está diseñada para ser multiplataforma. Aquí se describe la estrategia para desplegarla en la web y convertirla a aplicaciones de escritorio y móviles.

### 1. Despliegue Web

La aplicación se compone de un frontend estático y un backend dinámico, por lo que deben desplegarse por separado.

#### Frontend (con GitHub Pages)

El frontend se puede desplegar gratuitamente como un sitio estático en GitHub Pages.

1.  **Build:** Genera la versión de producción del frontend.
    ```bash
    # Dentro de la carpeta /frontend
    npm run build
    ```
    Esto creará una carpeta `dist` con los archivos estáticos.
2.  **Deploy:** Sube el contenido de la carpeta `dist` a un repositorio de GitHub y activa GitHub Pages en la configuración del repositorio, apuntando a la rama y carpeta correctas.

#### Backend (Node.js)

El backend no puede alojarse en GitHub Pages. Debe desplegarse en un servicio de hosting que soporte Node.js, como:
*   **Heroku**
*   **Vercel**
*   **Render**
*   **AWS / Google Cloud / Azure**

Una vez desplegado, asegúrate de configurar las variables de entorno necesarias (como la URL de la base de datos) y de que el frontend haga las peticiones a la URL de producción del backend.

**Automatización con GitHub Actions:**
Puedes automatizar el despliegue del backend usando GitHub Actions. Un workflow puede encargarse de instalar dependencias, correr tests y desplegar el código a tu proveedor de hosting cada vez que actualices la rama principal.

### 2. Conversión a Aplicación de Escritorio (Windows, macOS, Linux)

Puedes "envolver" tu aplicación web en una aplicación de escritorio nativa.

#### Opciones

*   **Tauri (Recomendado):** La opción más moderna. Crea aplicaciones extremadamente ligeras y rápidas usando el motor web del sistema operativo. Es más seguro y consume menos RAM. Requiere conocimientos básicos de Rust para funcionalidades avanzadas.
*   **Electron:** La opción más consolidada. Es más fácil de empezar si solo sabes JavaScript, pero las aplicaciones resultantes son mucho más pesadas.

#### Pasos (Ejemplo con Tauri)

1.  **Instalar Tauri:** Sigue las [guías de instalación](https://tauri.app/v1/guides/getting-started/prerequisites) para tu sistema operativo.
2.  **Añadir Tauri a tu Frontend:**
    ```bash
    # Dentro de la carpeta /frontend
    npm create tauri-app@latest -- --alpha
    ```
    Sigue los pasos para integrar Tauri con tu proyecto existente.
3.  **Desarrollo:** Ejecuta tu aplicación en modo de desarrollo de escritorio.
    ```bash
    # Dentro de la carpeta /frontend
    npm run tauri dev
    ```
4.  **Empaquetado:** Cuando estés listo, empaqueta tu aplicación para distribuirla.
    ```bash
    npm run tauri build
    ```

### 3. Conversión a Aplicación Móvil (iOS, Android)

#### Opción Recomendada: Capacitor

**Capacitor** es la mejor opción para reutilizar tu código web existente. "Envuelve" tu frontend en una aplicación móvil nativa sin necesidad de reescribir la interfaz.

#### Estrategia

Puedes seguir desarrollando tu aplicación web como hasta ahora. Cuando estés listo para crear la versión móvil, sigue estos pasos:

1.  **Añadir Capacitor al Frontend:**
    ```bash
    # Dentro de la carpeta /frontend
    npm install @capacitor/core @capacitor/cli
    npx cap init [nombre-app] [id-app] --web-dir "dist"
    ```
    *   `[nombre-app]`: El nombre de tu app (e.g., "Neural Notes 3D").
    *   `[id-app]`: Un identificador único (e.g., "com.neuralnotes.app").
    *   `--web-dir "dist"`: Le dice a Capacitor que use la carpeta de build de producción.

2.  **Instalar Plataformas:**
    ```bash
    # Instalar la plataforma iOS
    npm install @capacitor/ios
    npx cap add ios

    # Instalar la plataforma Android
    npm install @capacitor/android
    npx cap add android
    ```

3.  **Sincronizar y Compilar:**
    *   Cada vez que hagas cambios en tu frontend, compila la versión web (`npm run build`).
    *   Sincroniza los cambios con las plataformas móviles: `npx cap sync`.
    *   Abre el proyecto nativo en su respectivo IDE (Xcode para iOS, Android Studio para Android) para compilar y ejecutar en un dispositivo o emulador.
      ```bash
      npx cap open ios
      npx cap open android
      ```
