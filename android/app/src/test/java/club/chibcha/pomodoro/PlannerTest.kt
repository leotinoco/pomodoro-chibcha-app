package club.chibcha.pomodoro

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.OffsetDateTime
import java.time.ZoneId

class PlannerTest {
    private val bogota = ZoneId.of("America/Bogota")
    private val now = millis("2026-12-31T08:00:00-05:00")

    private fun millis(iso: String) = OffsetDateTime.parse(iso).toInstant().toEpochMilli()

    private val meeting =
        JSONArray("""[{"id":"r1","summary":"Comité","start":{"dateTime":"2026-12-31T10:00:00-05:00"}}]""")

    private fun plan(
        settings: Settings = Settings(),
        events: JSONArray = JSONArray(),
        tasks: JSONArray = JSONArray(),
        taskAlarms: Map<String, String> = emptyMap(),
        doneEvents: Set<String> = emptySet(),
        fired: Set<String> = emptySet(),
        now: Long = this.now,
    ) = Planner.plan(settings, events, tasks, taskAlarms, doneEvents, fired, now, bogota)

    @Test
    fun `la reunion suena los minutos elegidos antes`() {
        val alarm = plan(Settings(minutesBefore = 15), meeting).single()
        assertEquals("Comité", alarm.title)
        assertEquals(millis("2026-12-31T09:45:00-05:00"), alarm.at)
    }

    @Test
    fun `una reunion conocida tarde suena al empezar, pero no dos veces`() {
        val late = millis("2026-12-31T09:55:00-05:00")
        val alarm = plan(events = meeting, now = late).single()
        assertEquals(millis("2026-12-31T10:00:00-05:00"), alarm.at)
        assertEquals(emptyList<Alarm>(), plan(events = meeting, now = late, fired = setOf(alarm.key)))
    }

    @Test
    fun `no suenan eventos de todo el dia, marcados, pasados ni desactivados`() {
        val allDay = JSONArray("""[{"id":"r2","summary":"Festivo","start":{"date":"2027-01-01"}}]""")
        assertEquals(emptyList<Alarm>(), plan(events = allDay))
        assertEquals(emptyList<Alarm>(), plan(events = meeting, doneEvents = setOf("r1")))
        assertEquals(emptyList<Alarm>(), plan(events = meeting, now = millis("2026-12-31T10:00:00-05:00")))
        assertEquals(emptyList<Alarm>(), plan(Settings(meetings = false), meeting))
    }

    @Test
    fun `la tarea con fecha suena ese dia en hora local`() {
        val tasks = JSONArray("""[{"id":"t1","title":"Informe","due":"2027-01-02T00:00:00.000Z"}]""")
        assertEquals(millis("2027-01-02T09:00:00-05:00"), plan(tasks = tasks).single().at)
        assertEquals(emptyList<Alarm>(), plan(Settings(taskTime = ""), tasks = tasks))
        assertEquals(emptyList<Alarm>(), plan(Settings(tasks = false), tasks = tasks))
    }

    @Test
    fun `la alarma propia manda sobre la fecha y no exige fecha`() {
        val tasks = JSONArray(
            """[{"id":"t1","title":"Informe","due":"2027-01-02T00:00:00.000Z"},{"id":"t2","title":"Llamar"}]""",
        )
        val alarms = plan(tasks = tasks, taskAlarms = mapOf("t1" to "2027-01-01T15:30", "t2" to "2026-12-31T08:30"))
        assertEquals(listOf("Llamar", "Informe"), alarms.map { it.title })
        assertEquals(millis("2027-01-01T15:30:00-05:00"), alarms.last().at)
    }

    @Test
    fun `una hora ilegible no impide las demas alarmas`() {
        val tasks = JSONArray("""[{"id":"t1","title":"Rara","due":"ayer"}]""")
        assertEquals(1, plan(events = meeting, tasks = tasks).size)
    }
}
