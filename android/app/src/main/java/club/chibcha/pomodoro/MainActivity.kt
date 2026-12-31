package club.chibcha.pomodoro

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings as SystemSettings
import android.view.View
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.Toast
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import kotlin.concurrent.thread

/** Muestra la web y atiende los mensajes de lib/androidApp.ts. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var offline: View
    private var page: JavaScriptReplyProxy? = null
    private val onAlarmsChange: () -> Unit = ::sendState

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        applySystemBarPadding(findViewById(R.id.root))
        web = findViewById(R.id.web)
        offline = findViewById(R.id.offline)
        findViewById<Button>(R.id.retry).setOnClickListener { web.reload() }

        setUpWebView()
        Alarms.onChange = onAlarmsChange
        Alarms.update(this)
        SyncJob.schedule(this)

        if (!Store(this).askedNotifications) requestNotifications()
        if (!handleLogin(intent)) web.loadUrl(BuildConfig.BASE_URL)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleLogin(intent)
    }

    override fun onResume() {
        super.onResume()
        // Sin permiso de notificaciones ésta es la única forma de apagarla.
        if (AlarmService.ringing.isNotEmpty()) startActivity(Intent(this, AlarmActivity::class.java))
        sendState() // Los permisos pudieron cambiar en los ajustes del teléfono
        val app = applicationContext
        thread { Session.sync(app) }
    }

    override fun onDestroy() {
        if (Alarms.onChange === onAlarmsChange) Alarms.onChange = null
        web.destroy()
        super.onDestroy()
    }

    // Android 13+ sólo avisa del gesto «atrás» a quien se registra; se registra
    // mientras haya a dónde volver, para que en el inicio cierre la app.
    private var backCallback: OnBackInvokedCallback? = null

    private fun updateBackHandling() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        val current = backCallback
        if (web.canGoBack() && current == null) {
            backCallback = OnBackInvokedCallback { web.goBack() }.also {
                onBackInvokedDispatcher.registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    it,
                )
            }
        } else if (!web.canGoBack() && current != null) {
            onBackInvokedDispatcher.unregisterOnBackInvokedCallback(current)
            backCallback = null
        }
    }

    @SuppressLint("GestureBackNavigation") // Sólo se usa antes de Android 13
    @Deprecated("Reemplazado por OnBackInvokedCallback desde Android 13")
    override fun onBackPressed() {
        @Suppress("DEPRECATION")
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    @SuppressLint("SetJavaScriptEnabled") // Sólo carga el sitio propio
    private fun setUpWebView() {
        web.setBackgroundColor(Color.TRANSPARENT)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            private var failed = false

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (isOwnSite(request.url)) return false
                openExternal(request.url)
                return true
            }

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                failed = false
                page = null
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) failed = true
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
                updateBackHandling()
            }

            // Android puede cerrar el motor web para liberar memoria; sin esto
            // se llevaba consigo la app.
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                offline.visibility = if (failed) View.VISIBLE else View.GONE
            }
        }

        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            toast(R.string.webview_outdated)
            return
        }
        WebViewCompat.addWebMessageListener(
            web,
            "ChibchaAndroid",
            setOf(BuildConfig.BASE_URL),
        ) { _, message, _, isMainFrame, reply ->
            if (isMainFrame) message.data?.let { onMessage(JSONObject(it), reply) }
        }
    }

    private fun isOwnSite(url: Uri): Boolean {
        val own = Uri.parse(BuildConfig.BASE_URL)
        return url.scheme == own.scheme && url.authority == own.authority
    }

    /** Meet, Calendar, teléfonos… en su propia app o en el navegador. */
    private fun openExternal(url: Uri) {
        if (url.scheme !in setOf("https", "http", "tel", "mailto")) return
        val action = if (url.scheme == "tel") Intent.ACTION_DIAL else Intent.ACTION_VIEW
        try {
            startActivity(Intent(action, url))
        } catch (_: ActivityNotFoundException) {
            // Ninguna app lo abre: no hay nada que hacer.
        }
    }

    private fun onMessage(message: JSONObject, reply: JavaScriptReplyProxy) {
        page = reply
        when (message.getString("type")) {
            "hello" -> sendState()
            "login" -> openLogin()
            "test" -> Alarms.test(this)
            "fixPermissions" -> fixPermissions()
            "settings" -> Alarms.update(this) {
                settings = Settings.fromJson(message.getJSONObject("settings"))
            }
            "taskAlarm" -> Alarms.update(this) {
                val id = message.getString("id")
                taskAlarms = if (message.isNull("at")) taskAlarms - id
                else taskAlarms + (id to message.getString("at"))
            }
            "sync" -> Alarms.update(this) {
                save(
                    message.optJSONArray("events"),
                    message.optJSONArray("tasks"),
                    message.optJSONArray("localTasks"),
                )
                message.optJSONArray("doneEvents")?.let { done ->
                    doneEvents = (0 until done.length()).mapTo(mutableSetOf(), done::getString)
                }
            }
            "signedOut" -> Alarms.update(this) {
                save(JSONArray(), JSONArray())
                doneEvents = emptySet()
                snoozed = emptyList()
                val local = localTasks.objects().map { it.optString("id") }.toSet()
                taskAlarms = taskAlarms.filterKeys { it in local }
            }
        }
    }

    private fun sendState() {
        val page = page ?: return
        val store = Store(this)
        val state = JSONObject()
            .put("settings", store.settings.toJson())
            .put("taskAlarms", JSONObject(store.taskAlarms))
            .put("notificationsAllowed", Notifications.allowed(this))
            .put("fullScreenAllowed", Notifications.fullScreenAllowed(this))
            .put("next", Alarms.next(store)?.toJson() ?: JSONObject.NULL)
        page.postMessage(state.toString())
    }

    // ── Inicio de sesión ──

    private fun openLogin() {
        try {
            CustomTabsIntent.Builder().build().launchUrl(this, Uri.parse(Session.newLoginUrl(this)))
        } catch (_: ActivityNotFoundException) {
            toast(R.string.no_browser)
        }
    }

    private fun handleLogin(intent: Intent): Boolean {
        val code = intent.data?.takeIf { it.scheme == "pomodorochibcha" }?.getQueryParameter("code") ?: return false
        intent.data = null
        thread {
            val ok = Session.redeem(applicationContext, code)
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                if (!ok) toast(R.string.login_failed)
                web.loadUrl(BuildConfig.BASE_URL)
            }
        }
        return true
    }

    // ── Permisos ──

    private fun requestNotifications() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        Store(this).askedNotifications = true
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
    }

    private fun fixPermissions() {
        if (!Notifications.allowed(this)) {
            val canAsk = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)
            if (canAsk) {
                requestNotifications()
            } else {
                startActivity(
                    Intent(SystemSettings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(SystemSettings.EXTRA_APP_PACKAGE, packageName),
                )
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startActivity(
                Intent(
                    SystemSettings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                    Uri.parse("package:$packageName"),
                ),
            )
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        sendState()
    }

    private fun toast(message: Int) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()
}

/** Deja el contenido fuera de las barras del sistema, la cámara y el teclado. */
fun applySystemBarPadding(view: View) {
    ViewCompat.setOnApplyWindowInsetsListener(view) { target, insets ->
        val bars = insets.getInsets(
            WindowInsetsCompat.Type.systemBars() or
                WindowInsetsCompat.Type.displayCutout() or
                WindowInsetsCompat.Type.ime(),
        )
        target.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        WindowInsetsCompat.CONSUMED
    }
}
