# EfinanceLite

App de finanzas personales bimoneda (**PYG / USD**) donde cada usuario inicia sesión con su propia cuenta de Google y sus datos se guardan exclusivamente en una hoja de cálculo creada automáticamente en **su propio Google Drive**.

## Configuración de Google Cloud (OAuth + Sheets)

1. Entrá a [Google Cloud Console](https://console.cloud.google.com/) y creá un proyecto nuevo (por ejemplo `efinance-lite`).
2. Habilitá estas dos APIs en **APIs y servicios → Biblioteca**:
   - **Google Sheets API**
   - **Google Drive API**
3. Configurá la **Pantalla de consentimiento de OAuth**:
   - Tipo: **Externo** (en modo *Testing* / Prueba).
   - Scopes recomendados:
     - `https://www.googleapis.com/auth/drive.file`
     - `https://www.googleapis.com/auth/userinfo.email`
     - `https://www.googleapis.com/auth/userinfo.profile`
   - En **Usuarios de prueba (Test users)** agregá tu correo y los correos Gmail de tu novia/amigos.
4. En **Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**.
   - **Orígenes de JavaScript autorizados**:
     - `http://localhost:8081` (para desarrollo local)
     - `https://tu-app.vercel.app` (tu dominio en Vercel)
5. Copiá el **Client ID** en `.env` (local) y en las variables de entorno de Vercel:
   ```env
   EXPO_PUBLIC_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
   ```

## Desarrollo local

```bash
npm install
npm run web
```
