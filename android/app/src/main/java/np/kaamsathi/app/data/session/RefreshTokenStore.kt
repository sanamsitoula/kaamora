package np.kaamsathi.app.data.session

import android.annotation.SuppressLint
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.ProviderException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Where the refresh token rests. Calls block, so make them off the main thread. */
interface RefreshTokenStore {
    fun read(): String?

    /** Returns only once the token is on disk, or false when it could not be stored. */
    fun write(token: String): Boolean
    fun clear()
}

/**
 * Keeps the refresh token in private preferences, encrypted with an AES-GCM key that never
 * leaves the Android Keystore. A copied preferences file is useless without this device.
 */
class KeystoreRefreshTokenStore(context: Context) : RefreshTokenStore {
    private val preferences = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    override fun read(): String? {
        val saved = preferences.getString(TOKEN, null) ?: return null
        val token = orNull { decrypt(Base64.decode(saved, Base64.NO_WRAP)) }
        // The key was lost or broken. Signing in again fixes it, with a new key.
        if (token == null) {
            clear()
            deleteKey()
        }
        return token
    }

    override fun write(token: String): Boolean {
        val encrypted = orNull { encrypt(token) } ?: run {
            deleteKey()
            orNull { encrypt(token) }
        }
        return encrypted != null && save(Base64.encodeToString(encrypted, Base64.NO_WRAP))
    }

    override fun clear() {
        // If the file cannot be changed, deleting the key makes what is left in it useless.
        if (!save(null)) deleteKey()
    }

    /** commit, not apply: a lost token signs the user out, so the caller must know. */
    @SuppressLint("UseKtx") // The KTX version hides whether it worked.
    private fun save(value: String?): Boolean =
        preferences.edit().putString(TOKEN, value).commit()

    private fun deleteKey() {
        orNull { KeyStore.getInstance(PROVIDER).apply { load(null) }.deleteEntry(ALIAS) }
    }

    /** The Keystore of some phones fails now and then, in several ways. */
    private fun <T : Any> orNull(block: () -> T): T? = try {
        block()
    } catch (e: GeneralSecurityException) {
        failed(e)
    } catch (e: ProviderException) {
        failed(e)
    } catch (e: IOException) {
        failed(e)
    } catch (e: IllegalArgumentException) {
        failed(e)
    }

    private fun failed(e: Exception): Nothing? {
        Log.w(LOG_TAG, "The Android Keystore failed", e)
        return null
    }

    private fun encrypt(text: String): ByteArray {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        return cipher.iv + cipher.doFinal(text.toByteArray())
    }

    private fun decrypt(data: ByteArray): String {
        require(data.size > IV_BYTES)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, data, 0, IV_BYTES))
        return String(cipher.doFinal(data, IV_BYTES, data.size - IV_BYTES))
    }

    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance(PROVIDER).apply { load(null) }
        (keyStore.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(
            ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(KEY_BITS)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
            .apply { init(spec) }
            .generateKey()
    }

    private companion object {
        const val LOG_TAG = "RefreshTokenStore"
        const val FILE = "session"
        const val TOKEN = "refresh_token"
        const val ALIAS = "kaamsathi_refresh_token"
        const val PROVIDER = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val KEY_BITS = 256
        const val IV_BYTES = 12
        const val TAG_BITS = 128
    }
}
