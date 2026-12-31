package club.chibcha.pomodoro

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.time.ZoneId

/**
 * Programa en el reloj del sistema sólo la próxima alarma; al sonar, programa
 * la siguiente. Todo cambio en `Store` pasa por aquí, bajo un mismo candado.
 */
object Alarms {
    private const val DAY = 24 * 60 * 60_000L
    /** Si el teléfono estuvo apagado, más tarde que esto ya no se timbra. */
    private const val LATE_LIMIT = 10 * 60_000L

    /** Lo usa MainActivity para mantener la interfaz al día. */
    @Volatile
    var onChange: (() -> Unit)? = null

    @Synchronized
    fun update(context: Context, change: Store.() -> Unit = {}) {
        val store = Store(context)
        store.change()

        val now = System.currentTimeMillis()
        store.fired = store.fired.filterValues { it > now - 2 * DAY }
        store.taskAlarms = store.taskAlarms.filterValues {
            (Planner.parseLocal(it, ZoneId.systemDefault()) ?: 0) > now - 7 * DAY
        }

        val fired = store.fired.keys
        // Vencidas hace un instante que AlarmReceiver aún no recoge.
        val pending = store.planned.filter { it.at <= now && it.key !in fired }
        val upcoming = Planner.plan(
            store.settings,
            store.events,
            JSONArray(store.tasks.objects() + store.localTasks.objects()),
            store.taskAlarms,
            store.doneEvents,
            fired,
            now,
            ZoneId.systemDefault(),
        )
        store.planned = (pending + upcoming).distinctBy { it.key }

        schedule(context, next(store))
        Handler(Looper.getMainLooper()).post { onChange?.invoke() }
    }

    fun next(store: Store): Alarm? = (store.planned + store.snoozed).minByOrNull { it.at }

    data class Due(val ringing: List<Alarm>, val missed: List<Alarm>)

    /** Retira las alarmas cuya hora llegó y programa la siguiente. */
    @Synchronized
    fun takeDue(context: Context): Due {
        val now = System.currentTimeMillis()
        val store = Store(context)
        val due = (store.planned + store.snoozed).filter { it.at <= now }
        val (ringing, missed) = due.partition { it.at > now - LATE_LIMIT }
        update(context) {
            planned = planned.filter { it.at > now }
            snoozed = snoozed.filter { it.at > now }
            fired = fired + ringing.associate { it.key to now }
        }
        return Due(ringing, missed)
    }

    fun snooze(context: Context, alarms: List<Alarm>) = update(context) {
        val at = System.currentTimeMillis() + settings.snoozeMinutes * 60_000L
        val keys = alarms.map { it.key }.toSet()
        snoozed = snoozed.filter { it.key !in keys } + alarms.map { it.copy(at = at) }
    }

    fun test(context: Context) = update(context) {
        val alarm = Alarm("test", context.getString(R.string.test_title), System.currentTimeMillis() + 5_000)
        snoozed = snoozed.filter { it.key != alarm.key } + alarm
    }

    /** Recorta la respuesta a lo que necesita la alarma antes de guardarla. */
    fun compact(items: JSONArray, vararg fields: String): JSONArray =
        JSONArray(items.objects().map { JSONObject(it, fields) })

    private fun schedule(context: Context, alarm: Alarm?) {
        val manager = context.getSystemService(AlarmManager::class.java)
        val fire = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, AlarmReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        if (alarm == null) {
            manager.cancel(fire)
            return
        }
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        // setAlarmClock: exacta y sin las demoras del ahorro de batería.
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(alarm.at, open), fire)
    }
}
