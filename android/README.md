# App Android

Muestra la web de Pomodoro Chibcha y agrega lo que un navegador no puede hacer:
timbrar como un despertador antes de una reunión o a la hora de una tarea, con
la app cerrada, la pantalla bloqueada y sin internet.

## Instalar en el celular

1. La app carga `https://pomodoro.chibcha.club`: publica primero los cambios de
   la web que necesite.
2. Descárgala en el celular desde `https://pomodoro.chibcha.club/android`.
3. Ábrelo en el celular y acepta «instalar apps desconocidas» para la app desde
   la que lo abriste.
4. Abre Pomodoro Chibcha, permite las notificaciones e inicia sesión con Google.
5. En **Alarmas**, toca **Probar alarma** y bloquea la pantalla: debe timbrar a
   los 5 segundos.

En Xiaomi, Huawei, Oppo, Vivo y algunos Samsung conviene permitir además el
inicio automático y quitar la restricción de batería a la app. Si se usa
«Forzar detención», Android borra las alarmas hasta que se vuelva a abrir.

## Compilar

Requiere JDK 17 o superior y el SDK de Android (`JAVA_HOME` y `ANDROID_HOME`).

```powershell
$env:JAVA_HOME = 'D:\Android\jdk'; $env:ANDROID_HOME = 'D:\Android\sdk'
.\gradlew.bat :app:testDebugUnitTest :app:assembleRelease
```

El APK queda en `app/build/outputs/apk/release/app-release.apk`.

- **Firma**: usa la clave de este PC, `~/.android/debug.keystore`. Guarda una
  copia: un APK firmado con otra clave no se instala como actualización, hay que
  desinstalar antes. No sirve para Play Store.
- **Actualizar**: sube `versionCode` en `app/build.gradle.kts`. Copia el
  APK nuevo a `public/pomodoro-chibcha.apk` y cambia la versión y el tamaño en
  `app/android/page.tsx`. Los cambios de la web no necesitan un APK nuevo.
- **Probar con un servidor local**: `:app:assembleDebug -PbaseUrl=http://localhost:3000`
  y `adb reverse tcp:3000 tcp:3000`.

## Cómo funciona

| Archivo | Qué hace |
| --- | --- |
| `Planner.kt` | Decide qué alarmas hay por delante (con pruebas) |
| `Alarms.kt` | Programa la próxima en el reloj del sistema |
| `AlarmService.kt`, `AlarmActivity.kt` | Timbre, vibración y pantalla de la alarma |
| `SyncJob.kt`, `Session.kt` | Busca cambios cada media hora e inicia sesión |
| `MainActivity.kt` | Muestra la web y atiende a `lib/androidApp.ts` |

El inicio de sesión pasa por el navegador porque Google lo bloquea dentro de las
apps; el paso de la sesión se explica en `lib/mobileAuth.ts`.

## Límites

- Las reuniones salen del calendario principal, de hoy y mañana. Los eventos de
  todo el día no suenan. Una reunión rechazada sí suena, porque la app no lee la
  lista de asistentes; márcala como hecha para silenciarla.
- Una reunión creada en otro dispositivo se conoce en la siguiente sincronización.
  Si para entonces ya pasó el aviso previo, suena a la hora de inicio.
- Google Tasks no guarda horas: las que se ponen con la campana quedan sólo en
  el teléfono.
- Tras reiniciar el teléfono, las alarmas vuelven al desbloquearlo la primera vez.
- El fin de un Pomodoro sigue sonando sólo con la app abierta.
