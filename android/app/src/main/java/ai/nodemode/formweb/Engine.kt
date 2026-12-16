package ai.nodemode.formweb

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import java.util.concurrent.Executors

class Engine(private val context: Context) {
    data class Address(val origin: String, val key: String)

    private companion object {
        const val WATCH_MS = 5000L
    }

    private val worker = Executors.newSingleThreadExecutor { task -> Thread(task, "formweb-python").apply { isDaemon = true } }
    private val main = Handler(Looper.getMainLooper())
    private val waiting = mutableListOf<(Result<Address>) -> Unit>()
    private var outcome: Result<Address>? = null
    private var starting = false

    private fun watch() {
        Thread({
            val module = Python.getInstance().getModule("formweb_android")
            while (runCatching { module.callAttr("alive").toBoolean() }.getOrDefault(false)) Thread.sleep(WATCH_MS)
            EngineProvider.clear()
        }, "formweb-engine-watch").apply { isDaemon = true }.start()
    }

    fun whenReady(done: (Result<Address>) -> Unit) {
        outcome?.let { done(it); return }
        waiting.add(done)
        if (starting) return
        starting = true
        worker.execute {
            val result = runCatching {
                if (!Python.isStarted()) Python.start(AndroidPlatform(context))
                val said = Python.getInstance().getModule("formweb_android")
                    .callAttr("start", context.filesDir.absolutePath, context.applicationInfo.nativeLibraryDir, Secrets.hex(context)).toString()
                val parts = said.split("\n", limit = 2)
                require(parts.size == 2 && parts[0].startsWith("http://127.0.0.1:")) { "the engine gave no address" }
                Address(parts[0], parts[1])
            }
            result.onSuccess { EngineProvider.publish(it.origin, it.key, "/mcp") }.onFailure { EngineProvider.clear() }
            if (result.isSuccess) watch()
            main.post {
                outcome = result
                starting = false
                val calls = waiting.toList()
                waiting.clear()
                calls.forEach { it(result) }
            }
        }
    }
}
