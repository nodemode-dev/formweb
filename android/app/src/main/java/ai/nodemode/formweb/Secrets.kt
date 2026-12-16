package ai.nodemode.formweb

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object Secrets {
    private const val STORE = "AndroidKeyStore"
    private const val ALIAS = "formweb-secrets"
    private const val PREFS = "formweb-secrets"
    private const val WRAPPED = "wrapped"

    private fun wrapping(): SecretKey {
        val store = KeyStore.getInstance(STORE).apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE)
        maker.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build())
        return maker.generateKey()
    }

    fun hex(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val key = wrapping()
        val kept = prefs.getString(WRAPPED, null)?.let { Base64.decode(it, Base64.NO_WRAP) }
        val secret = if (kept != null && kept.size > 12) {
            Cipher.getInstance("AES/GCM/NoPadding").run {
                init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, kept.copyOfRange(0, 12)))
                doFinal(kept.copyOfRange(12, kept.size))
            }
        } else {
            val fresh = ByteArray(32).also { SecureRandom().nextBytes(it) }
            val sealed = Cipher.getInstance("AES/GCM/NoPadding").run {
                init(Cipher.ENCRYPT_MODE, key)
                iv + doFinal(fresh)
            }
            prefs.edit().putString(WRAPPED, Base64.encodeToString(sealed, Base64.NO_WRAP)).apply()
            fresh
        }
        return secret.joinToString("") { "%02x".format(it) }
    }
}
