package ai.nodemode.formweb

import android.app.Application

class FormwebApp : Application() {
    val engine: Engine by lazy { Engine(this) }
}
