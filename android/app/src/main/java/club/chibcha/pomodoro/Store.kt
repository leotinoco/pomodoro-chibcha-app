package club.chibcha.pomodoro

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Todo lo que la app guarda en el teléfono. Modificar sólo dentro de `Alarms`. */
class Store(context: Context) {
    private val prefs = context.getSharedPreferences("alarms", Context.MODE_PRIVATE)

    var settings: Settings
        get() = Settings.fromJson(readObject("settings"))
        set(value) = write("settings", value.toJson())

    var events: JSONArray by JsonArrayPref("events")
    var tasks: JSONArray by JsonArrayPref("tasks")
    var localTasks: JSONArray by JsonArrayPref("localTasks")

    var doneEvents: Set<String>
        get() = readArray("doneEvents").let { a -> (0 until a.length()).mapTo(mutableSetOf(), a::getString) }
        set(value) = write("doneEvents", JSONArray(value))

    /** Alarmas puestas a mano: id de tarea → hora local "yyyy-MM-ddTHH:mm". */
    var taskAlarms: Map<String, String>
        get() = readObject("taskAlarms").let { o -> o.keys().asSequence().associateWith(o::getString) }
        set(value) = write("taskAlarms", JSONObject(value))

    var planned: List<Alarm> by AlarmListPref("planned")
    /** Pospuestas y de prueba: no dependen de los datos de Google. */
    var snoozed: List<Alarm> by AlarmListPref("snoozed")

    /** Claves que ya sonaron → cuándo. */
    var fired: Map<String, Long>
        get() = readObject("fired").let { o -> o.keys().asSequence().associateWith(o::getLong) }
        set(value) = write("fired", JSONObject(value))

    var loginVerifier: String?
        get() = prefs.getString("loginVerifier", null)
        set(value) = prefs.edit().putString("loginVerifier", value).apply()

    var askedNotifications: Boolean
        get() = prefs.getBoolean("askedNotifications", false)
        set(value) = prefs.edit().putBoolean("askedNotifications", value).apply()

    private fun readObject(key: String) = JSONObject(prefs.getString(key, null) ?: "{}")
    private fun readArray(key: String) = JSONArray(prefs.getString(key, null) ?: "[]")

    // commit: el proceso puede morir apenas termina un receptor o servicio.
    private fun write(key: String, value: Any) {
        prefs.edit().putString(key, value.toString()).commit()
    }

    private inner class JsonArrayPref(private val key: String) {
        operator fun getValue(store: Store, property: Any?): JSONArray = readArray(key)
        operator fun setValue(store: Store, property: Any?, value: JSONArray) = write(key, value)
    }

    private inner class AlarmListPref(private val key: String) {
        operator fun getValue(store: Store, property: Any?): List<Alarm> =
            readArray(key).objects().map(Alarm::fromJson)

        operator fun setValue(store: Store, property: Any?, value: List<Alarm>) =
            write(key, JSONArray(value.map(Alarm::toJson)))
    }
}
