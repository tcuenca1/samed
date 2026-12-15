# SAMed Enfermería — Aplicación Móvil Android (`CI-603`)

Responsable: Neyls · Procesos: `PN-05`, `PN-06` · Requisitos clave: `RF-014`, `RF-015`, `RF-024`, `RF-026`, `RF-027`, `RNF-010`, `RNF-015`, `RNF-111`.

## 1. Alcance y versiones objetivo

Esta aplicación implementa el cliente móvil de Enfermería para dispositivos Android compartidos:

- **Framework:** Expo SDK 52 (`expo ~52.0.0`), React Native `0.76.5`, TypeScript (`strict: true`).
- **Versión mínima de Android declarada (`RNF-010`):** **Android 11 (API level 30)** (`minSdkVersion: 30` en `app.json`).
- **Versión objetivo de compilación:** Android 14 (API level 34).
- **Capacidades integradas:**
  - `expo-camera`: escaneo de código QR de pulsera del paciente (`RN-005`).
  - `expo-secure-store`: almacenamiento cifrado de tokens de sesión JWT (`RNF-111`).
  - `expo-notifications`: avisos de dosis próximas y atrasadas (`PN-06`).
  - `@react-native-community/netinfo`: detección de pérdida de conexión para bloquear confirmaciones offline (`RNF-015`).

## 2. Ejecución local

Desde la carpeta `apps/mobile/`:

```bash
npm install
npx expo start
```

Para abrir directamente en emulador o dispositivo Android conectado por ADB:

```bash
npx expo start --android
```

Para validar tipos de TypeScript:

```bash
npm run typecheck
```

## 3. Configuración de API

Configura la URL base de la API de SAMed mediante la variable de entorno `EXPO_PUBLIC_API_URL` (sin incluir secretos ni credenciales reales). Si no se define, la aplicación usa por defecto `http://10.0.2.2:3000/api/v1` (puente hacia `localhost` desde el emulador Android).

## 4. Estado de verificación y evidencia

- **Estructura base (`CI-603`):** creada y lista para conectar a la API REST (`AS-009`).
- **Captura y ejecución en Android real/emulador (`EVI-MOV-NNN`):** **Pendiente** hasta ejecutar `npm install`, levantar la API de SAMed y probar `PN-05` y `PN-06` en un dispositivo físico o emulador con Android 11 (API 30) o superior.
