package club.chibcha.pomodoro

import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import org.json.JSONArray

/** Timbra y vibra en bucle hasta que se apague, se posponga o pasen 5 minutos. */
class AlarmService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private val vibrator by lazy { getSystemService(Vibrator::class.java) }
    private var player: MediaPlayer? = null

    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    // Pausa la música de otras apps mientras timbra.
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(attributes)
        .build()

    private val timeout = Runnable {
        ringing.forEach { Notifications.showMissed(this, it) }
        stopSelf()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_RING -> {
                val alarms = JSONArray(intent.getStringExtra(EXTRA_ALARMS)).objects().map(Alarm::fromJson)
                start((ringing + alarms).distinctBy { it.key })
            }
            ACTION_SNOOZE -> {
                Alarms.snooze(this, ringing)
                stopSelf()
            }
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun start(alarms: List<Alarm>) {
        ringing = alarms
        val notification = Notifications.ringing(this, alarms)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                Notifications.RINGING_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED,
            )
        } else {
            startForeground(Notifications.RINGING_ID, notification)
        }

        if (player == null) {
            audio.requestAudioFocus(focus)
            player = play(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
                ?: play(Uri.parse("android.resource://$packageName/${R.raw.alarm_fallback}"))
            if (Store(this).settings.vibrate) {
                @Suppress("DEPRECATION") // VibrationAttributes exige Android 13
                vibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 700), 0), attributes)
            }
        }
        handler.removeCallbacks(timeout)
        handler.postDelayed(timeout, RING_LIMIT)
        onRingingChange?.invoke()
    }

    /** Null si el tono no se puede leer (borrado, o en una tarjeta SD ausente). */
    private fun play(uri: Uri): MediaPlayer? {
        val player = MediaPlayer()
        return try {
            player.apply {
                setAudioAttributes(attributes)
                setDataSource(this@AlarmService, uri)
                isLooping = true
                setWakeMode(this@AlarmService, PowerManager.PARTIAL_WAKE_LOCK)
                prepare()
                start()
            }
        } catch (error: Exception) {
            Log.w("AlarmService", "No se pudo reproducir $uri", error)
            player.release()
            null
        }
    }

    override fun onDestroy() {
        handler.removeCallbacks(timeout)
        player?.release()
        player = null
        vibrator.cancel()
        audio.abandonAudioFocusRequest(focus)
        ringing = emptyList()
        onRingingChange?.invoke()
        super.onDestroy()
    }

    companion object {
        const val ACTION_DISMISS = "dismiss"
        const val ACTION_SNOOZE = "snooze"
        private const val ACTION_RING = "ring"
        private const val EXTRA_ALARMS = "alarms"
        private const val RING_LIMIT = 5 * 60_000L

        /** Lo que suena ahora mismo; vacío si no hay alarma sonando. */
        @Volatile
        var ringing: List<Alarm> = emptyList()
            private set

        /** Lo usa AlarmActivity para cerrarse o actualizarse. */
        var onRingingChange: (() -> Unit)? = null

        fun ring(context: Context, alarms: List<Alarm>) {
            context.startForegroundService(
                Intent(context, AlarmService::class.java)
                    .setAction(ACTION_RING)
                    .putExtra(EXTRA_ALARMS, JSONArray(alarms.map(Alarm::toJson)).toString()),
            )
        }

        private fun action(context: Context, action: String) =
            Intent(context, AlarmService::class.java).setAction(action)

        fun send(context: Context, action: String) {
            context.startService(action(context, action))
        }

        fun pendingAction(context: Context, action: String): PendingIntent =
            PendingIntent.getService(context, 0, action(context, action), PendingIntent.FLAG_IMMUTABLE)
    }
}
