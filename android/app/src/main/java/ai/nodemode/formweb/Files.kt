package ai.nodemode.formweb

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream

object Files {
    private const val NAME_MAX = 120
    private val unsafe = Regex("[^A-Za-z0-9 ._()-]")
    private val kinds = listOf(".fweb", ".fpub", ".json", ".zip")

    fun home(context: Context): File = File(context.filesDir, "FormWeb").canonicalFile.apply { mkdirs() }

    fun inbox(context: Context): File = File(home(context), "Inbox").apply { mkdirs() }

    fun displayName(context: Context, uri: Uri): String? = runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    }.getOrNull() ?: uri.lastPathSegment?.substringAfterLast('/')

    private fun safe(name: String, fallback: String): String = unsafe.replace(name, "_").trim('.', ' ').ifEmpty { fallback }.take(NAME_MAX)

    fun bringIn(context: Context, uri: Uri): File? = runCatching {
        val given = safe(displayName(context, uri).orEmpty(), "Site.fweb")
        val name = if (kinds.any { given.lowercase().endsWith(it) }) given else "${given.substringBeforeLast('.')}.fweb"
        val stem = name.substringBeforeLast('.')
        val ext = name.substringAfterLast('.')
        var target = File(inbox(context), name)
        var n = 2
        while (target.exists()) target = File(inbox(context), "$stem ($n).$ext").also { n++ }
        context.contentResolver.openInputStream(uri)?.use { input -> FileOutputStream(target).use { input.copyTo(it) } }
            ?: return null
        target
    }.getOrNull()

    fun outgoing(context: Context, name: String, base64: String): File? = runCatching {
        val folder = File(home(context), "Outbox").apply { mkdirs() }
        folder.listFiles()?.forEach { it.delete() }
        val target = File(folder, safe(name, "FormWeb download"))
        FileOutputStream(target).use { it.write(Base64.decode(base64, Base64.DEFAULT)) }
        target
    }.getOrNull()

    fun copyOut(context: Context, file: File, uri: Uri): Boolean = runCatching {
        context.contentResolver.openOutputStream(uri, "wt")?.use { out -> FileInputStream(file).use { it.copyTo(out) } } != null
    }.getOrDefault(false)
}
