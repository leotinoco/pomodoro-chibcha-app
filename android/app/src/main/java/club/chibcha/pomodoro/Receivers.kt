package club.chibcha.pomodoro

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Llegó la hora de la próxima alarma. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val due = Alarms.takeDue(context)
        due.missed.forEach { Notifications.showMissed(context, it) }
        if (due.ringing.isNotEmpty()) AlarmService.ring(context, due.ringing)
    }
}

class RescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Alarms.update(context)
        SyncJob.schedule(context)
    }
}
