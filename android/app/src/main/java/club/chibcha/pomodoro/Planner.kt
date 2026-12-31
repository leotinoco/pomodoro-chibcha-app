package club.chibcha.pomodoro

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeParseException

data class Alarm(val key: String, val title: String, val at: Long, val startsAt: Long? = null) {
    fun toJson(): JSONObject = JSONObject()
        .put("key", key)
        .put("title", title)
        .put("at", at)
        .apply { startsAt?.let { put("startsAt", it) } }

    companion object {
        fun fromJson(json: JSONObject) = Alarm(
            json.getString("key"),
            json.getString("title"),
            json.getLong("at"),
            if (json.has("startsAt")) json.getLong("startsAt") else null,
        )
    }
}

data class Settings(
    val meetings: Boolean = true,
    val minutesBefore: Int = 10,
    val tasks: Boolean = true,
    /** "HH:mm" para tareas con fecha y sin alarma propia; vacío = no suenan. */
    val taskTime: String = "09:00",
    val vibrate: Boolean = true,
    val snoozeMinutes: Int = 5,
) {
    fun toJson(): JSONObject = JSONObject()
        .put("meetings", meetings)
        .put("minutesBefore", minutesBefore)
        .put("tasks", tasks)
        .put("taskTime", taskTime)
        .put("vibrate", vibrate)
        .put("snoozeMinutes", snoozeMinutes)

    companion object {
        fun fromJson(json: JSONObject): Settings {
            val default = Settings()
            return Settings(
                json.optBoolean("meetings", default.meetings),
                json.optInt("minutesBefore", default.minutesBefore).coerceIn(0, 24 * 60),
                json.optBoolean("tasks", default.tasks),
                json.optString("taskTime", default.taskTime),
                json.optBoolean("vibrate", default.vibrate),
                json.optInt("snoozeMinutes", default.snoozeMinutes).coerceIn(1, 60),
            )
        }
    }
}

/** Decide qué alarmas hay por delante. Sin dependencias de Android: se prueba en PlannerTest. */
object Planner {
    fun plan(
        settings: Settings,
        events: JSONArray,
        tasks: JSONArray,
        taskAlarms: Map<String, String>,
        doneEvents: Set<String>,
        fired: Set<String>,
        now: Long,
        zone: ZoneId,
    ): List<Alarm> {
        val alarms = mutableListOf<Alarm>()

        if (settings.meetings) {
            for (event in events.objects()) {
                val id = event.optString("id")
                // Los eventos de todo el día no traen hora y no suenan.
                val start = parseInstant(event.optJSONObject("start")?.optString("dateTime")) ?: continue
                if (id in doneEvents || start <= now) continue

                // La hora va en la clave: una reunión que se mueve vuelve a sonar.
                val key = "event:$id:$start"
                val early = start - settings.minutesBefore * 60_000L
                val at = when {
                    early > now -> early
                    // Reunión que se conoció tarde: al menos avisa al empezar.
                    key !in fired -> start
                    else -> continue
                }
                alarms += Alarm(key, event.optString("summary"), at, start)
            }
        }

        if (settings.tasks) {
            for (task in tasks.objects()) {
                val id = task.optString("id")
                val at = parseLocal(taskAlarms[id], zone)
                    ?: parseDue(task.optString("due"), settings.taskTime, zone)
                    ?: continue
                if (at > now) alarms += Alarm("task:$id:$at", task.optString("title"), at)
            }
        }

        return alarms.sortedBy { it.at }
    }

    private fun parseInstant(value: String?): Long? = parse(value) {
        OffsetDateTime.parse(it).toInstant().toEpochMilli()
    }

    fun parseLocal(value: String?, zone: ZoneId): Long? = parse(value) {
        LocalDateTime.parse(it).atZone(zone).toInstant().toEpochMilli()
    }

    /** Google Tasks sólo guarda el día; la hora de `due` siempre es medianoche UTC. */
    private fun parseDue(due: String, time: String, zone: ZoneId): Long? = parse(due) {
        if (time.isEmpty()) return null
        LocalDate.parse(it.take(10)).atTime(LocalTime.parse(time)).atZone(zone).toInstant().toEpochMilli()
    }

    private inline fun parse(value: String?, block: (String) -> Long?): Long? {
        if (value.isNullOrEmpty()) return null
        return try {
            block(value)
        } catch (_: DateTimeParseException) {
            null
        }
    }
}

fun JSONArray.objects(): List<JSONObject> = (0 until length()).mapNotNull(::optJSONObject)
