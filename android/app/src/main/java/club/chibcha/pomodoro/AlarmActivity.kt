package club.chibcha.pomodoro

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView

/** Pantalla de la alarma, visible con el teléfono bloqueado. */
class AlarmActivity : Activity() {
    private val onRingingChange: () -> Unit = ::render

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
            @Suppress("DEPRECATION") // Desde 8.1 lo hace el manifiesto
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContentView(R.layout.activity_alarm)
        applySystemBarPadding(findViewById(R.id.root))
        findViewById<Button>(R.id.dismiss).setOnClickListener {
            AlarmService.send(this, AlarmService.ACTION_DISMISS)
        }
        findViewById<Button>(R.id.snooze).setOnClickListener {
            AlarmService.send(this, AlarmService.ACTION_SNOOZE)
        }
    }

    override fun onStart() {
        super.onStart()
        AlarmService.onRingingChange = onRingingChange
        render()
    }

    override fun onStop() {
        if (AlarmService.onRingingChange === onRingingChange) AlarmService.onRingingChange = null
        super.onStop()
    }

    private fun render() {
        val alarms = AlarmService.ringing
        if (alarms.isEmpty()) {
            finishAndRemoveTask()
            return
        }
        val detail = Notifications.detail(this, alarms)
        findViewById<TextView>(R.id.title).text = Notifications.title(alarms)
        findViewById<TextView>(R.id.detail).apply {
            text = detail
            visibility = if (detail.isEmpty()) View.GONE else View.VISIBLE
        }
        findViewById<Button>(R.id.snooze).text =
            getString(R.string.snooze, Store(this).settings.snoozeMinutes)
    }
}
