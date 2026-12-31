package club.chibcha.pomodoro

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.webkit.CookieManager
import kotlin.concurrent.thread

/** Busca reuniones y tareas nuevas cada media hora, aunque la app esté cerrada. */
class SyncJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        CookieManager.getInstance() // El WebView se inicializa en el hilo principal
        thread {
            Session.sync(applicationContext)
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters) = false

    companion object {
        private const val ID = 1
        private const val PERIOD = 30 * 60_000L

        fun schedule(context: Context) {
            val scheduler = context.getSystemService(JobScheduler::class.java)
            // Reprogramarla reinicia el periodo: con abrir la app a menudo nunca corría.
            if (scheduler.getPendingJob(ID) != null) return
            scheduler.schedule(
                JobInfo.Builder(ID, ComponentName(context, SyncJob::class.java))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(PERIOD)
                    .setPersisted(true)
                    .build(),
            )
        }
    }
}
