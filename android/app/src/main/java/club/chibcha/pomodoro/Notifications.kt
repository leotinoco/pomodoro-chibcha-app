package club.chibcha.pomodoro

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.text.format.DateFormat
import java.util.Date

object Notifications {
    const val RINGING_ID = 1
    private const val ALARM_CHANNEL = "alarm"
    private const val MISSED_CHANNEL = "missed"

    private fun manager(context: Context): NotificationManager {
        val manager = context.getSystemService(NotificationManager::class.java)
        val alarm = NotificationChannel(
            ALARM_CHANNEL,
            context.getString(R.string.channel_alarm),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            // El sonido y la vibración los maneja AlarmService, en bucle.
            setSound(null, null)
            enableVibration(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        val missed = NotificationChannel(
            MISSED_CHANNEL,
            context.getString(R.string.channel_missed),
            NotificationManager.IMPORTANCE_DEFAULT,
        )
        manager.createNotificationChannels(listOf(alarm, missed))
        return manager
    }

    fun allowed(context: Context): Boolean {
        val manager = manager(context)
        return manager.areNotificationsEnabled() &&
            manager.getNotificationChannel(ALARM_CHANNEL).importance >= NotificationManager.IMPORTANCE_HIGH
    }

    fun fullScreenAllowed(context: Context) =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || manager(context).canUseFullScreenIntent()

    fun title(alarms: List<Alarm>) = alarms.joinToString("\n") { it.title }

    fun detail(context: Context, alarms: List<Alarm>): String {
        val alarm = alarms.singleOrNull() ?: return ""
        return when {
            alarm.key == "test" -> context.getString(R.string.test_detail)
            alarm.startsAt != null -> context.getString(
                R.string.meeting_detail,
                DateFormat.getTimeFormat(context).format(Date(alarm.startsAt)),
            )
            else -> context.getString(R.string.task_detail)
        }
    }

    fun ringing(context: Context, alarms: List<Alarm>): Notification {
        manager(context)
        val screen = PendingIntent.getActivity(
            context,
            1,
            Intent(context, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val dismiss = AlarmService.pendingAction(context, AlarmService.ACTION_DISMISS)
        val snooze = AlarmService.pendingAction(context, AlarmService.ACTION_SNOOZE)
        val snoozeLabel = context.getString(R.string.snooze, Store(context).settings.snoozeMinutes)
        return Notification.Builder(context, ALARM_CHANNEL)
            .setSmallIcon(R.drawable.ic_alarm)
            .setContentTitle(title(alarms).replace("\n", " · "))
            .setContentText(detail(context, alarms))
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(screen)
            .setFullScreenIntent(screen, true)
            .setDeleteIntent(dismiss) // Desde Android 14 se puede deslizar
            .addAction(Notification.Action.Builder(null, snoozeLabel, snooze).build())
            .addAction(Notification.Action.Builder(null, context.getString(R.string.dismiss), dismiss).build())
            .build()
    }

    fun showMissed(context: Context, alarm: Alarm) {
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = Notification.Builder(context, MISSED_CHANNEL)
            .setSmallIcon(R.drawable.ic_alarm)
            .setContentTitle(context.getString(R.string.missed_title, alarm.title))
            .setContentText(detail(context, listOf(alarm)))
            .setWhen(alarm.at)
            .setShowWhen(true)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager(context).notify(alarm.key, 2, notification)
    }
}
