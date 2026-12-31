package club.chibcha.pomodoro

import android.content.Context
import android.util.Base64
import android.webkit.CookieManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom

/**
 * Sesión con la web. Comparte las cookies del WebView, así la sincronización
 * en segundo plano usa la misma cuenta. El inicio de sesión se describe en
 * lib/mobileAuth.ts. Las llamadas de red van fuera del hilo principal.
 */
object Session {
    private const val COOKIE = "next-auth.session-token"

    private fun base64Url(bytes: ByteArray) =
        Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

    /** Dirección que inicia sesión en el navegador y vuelve a esta app. */
    fun newLoginUrl(context: Context): String {
        val verifier = base64Url(ByteArray(32).also(SecureRandom()::nextBytes))
        Store(context).loginVerifier = verifier
        val hash = MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray())
        return "${BuildConfig.BASE_URL}/mobile/login?challenge=${base64Url(hash)}"
    }

    /** Canjea el código que trajo el navegador. Sólo vale si lo pidió esta app. */
    fun redeem(context: Context, code: String): Boolean {
        val store = Store(context)
        val verifier = store.loginVerifier ?: return false
        store.loginVerifier = null

        val body = JSONObject().put("code", code).put("verifier", verifier).toString()
        return try {
            val connection = open("/api/mobile/session")
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.outputStream.use { it.write(body.toByteArray()) }
            (connection.responseCode == 200).also { ok ->
                if (ok) {
                    clearCookies()
                    saveCookies(connection)
                }
                connection.disconnect()
            }
        } catch (_: IOException) {
            false
        }
    }

    /** Trae reuniones y tareas. Lo que falle conserva la última copia. */
    fun sync(context: Context) {
        if (cookies().none { COOKIE in it }) return
        // Renueva la cookie: sin esto vencería a los 30 días sin abrir la app.
        get("/api/auth/session")
        val events = get("/api/calendar")?.optJSONArray("events")
        val tasks = get("/api/tasks")?.optJSONArray("tasks")
        // Pudo cerrarse la sesión mientras respondía el servidor.
        if (cookies().none { COOKIE in it }) return
        Alarms.update(context) { save(events, tasks) }
    }

    private fun get(path: String): JSONObject? = try {
        val connection = open(path)
        connection.setRequestProperty("Cookie", cookies().joinToString("; "))
        val body = if (connection.responseCode == 200) {
            saveCookies(connection)
            connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
        } else {
            null
        }
        connection.disconnect()
        body
    } catch (_: IOException) {
        null
    } catch (_: org.json.JSONException) {
        null
    }

    private fun open(path: String) = (URL(BuildConfig.BASE_URL + path).openConnection() as HttpURLConnection).apply {
        connectTimeout = 15_000
        readTimeout = 30_000
        instanceFollowRedirects = false
        useCaches = false
    }

    private fun cookies(): List<String> =
        CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)?.split("; ").orEmpty()

    private fun saveCookies(connection: HttpURLConnection) {
        val manager = CookieManager.getInstance()
        connection.headerFields
            .filterKeys { it.equals("Set-Cookie", ignoreCase = true) }
            .values.flatten()
            .forEach { manager.setCookie(BuildConfig.BASE_URL, it) }
        manager.flush()
    }

    private fun clearCookies() {
        val manager = CookieManager.getInstance()
        val secure = if (BuildConfig.BASE_URL.startsWith("https:")) "; Secure" else ""
        cookies().map { it.substringBefore("=") }.filter { COOKIE in it }.forEach {
            manager.setCookie(BuildConfig.BASE_URL, "$it=; Path=/; Max-Age=0$secure")
        }
    }
}

/** Guarda lo que haya llegado, sólo con los campos que usa la alarma. */
fun Store.save(events: JSONArray?, tasks: JSONArray?, localTasks: JSONArray? = null) {
    events?.let { this.events = Alarms.compact(it, "id", "summary", "start") }
    tasks?.let { this.tasks = Alarms.compact(it, "id", "title", "due") }
    localTasks?.let { this.localTasks = Alarms.compact(it, "id", "title", "due") }
}
