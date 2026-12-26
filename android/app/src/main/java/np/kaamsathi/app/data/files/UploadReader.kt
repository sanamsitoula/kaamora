package np.kaamsathi.app.data.files

import android.content.ContentResolver
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.core.net.toUri
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import kotlin.math.max
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import np.kaamsathi.app.domain.model.UploadFile

sealed interface ReadResult {
    data class Ready(val file: UploadFile) : ReadResult
    enum class Rejected : ReadResult { TOO_LARGE, WRONG_TYPE, UNREADABLE }
}

fun interface UploadReader {
    suspend fun read(uri: String): ReadResult
}

/**
 * Reads a picked photo into memory, within the server's limits on size and pixels.
 * Phone cameras often save larger or HEIC photos, which the server refuses, so those are re-saved
 * as JPEG.
 */
class ContentUploadReader(context: Context) : UploadReader {
    private val resolver: ContentResolver = context.contentResolver

    override suspend fun read(uri: String): ReadResult = withContext(Dispatchers.IO) {
        try {
            read(uri.toUri())
        } catch (_: IOException) {
            ReadResult.Rejected.UNREADABLE
        } catch (_: SecurityException) {
            // The grant ends when the picker's result is no longer held.
            ReadResult.Rejected.UNREADABLE
        }
    }

    private fun read(uri: Uri): ReadResult {
        val type = resolver.getType(uri).orEmpty()
        val sendAsIs = type in ACCEPTED_TYPES
        if (!sendAsIs && !type.startsWith("image/")) return ReadResult.Rejected.WRONG_TYPE
        val bytes = if (sendAsIs && pixels(uri) <= MAX_PIXELS) open(uri).use { it.readUpTo(MAX_BYTES) } else null
        return when {
            bytes != null -> ReadResult.Ready(UploadFile(bytes, type))
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> resave(uri)
            sendAsIs -> ReadResult.Rejected.TOO_LARGE
            else -> ReadResult.Rejected.WRONG_TYPE
        }
    }

    private fun open(uri: Uri): InputStream =
        resolver.openInputStream(uri) ?: throw IOException("No content")

    /** Reads only the size, not the picture. */
    private fun pixels(uri: Uri): Long {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        open(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IOException("Not a picture")
        return bounds.outWidth.toLong() * bounds.outHeight
    }

    @RequiresApi(Build.VERSION_CODES.P)
    private fun resave(uri: Uri): ReadResult {
        val source = ImageDecoder.createSource(resolver, uri)
        val bitmap = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
            val longest = max(info.size.width, info.size.height)
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            decoder.setTargetSampleSize(max(1, (longest + MAX_EDGE - 1) / MAX_EDGE))
        }
        val output = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, output)
        bitmap.recycle()
        if (output.size() > MAX_BYTES) return ReadResult.Rejected.TOO_LARGE
        return ReadResult.Ready(UploadFile(output.toByteArray(), "image/jpeg"))
    }

    /** Returns null when there is more than [limit], without reading the rest. */
    private fun InputStream.readUpTo(limit: Int): ByteArray? {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(BUFFER_BYTES)
        while (true) {
            val count = read(buffer)
            if (count < 0) return output.toByteArray()
            if (output.size() + count > limit) return null
            output.write(buffer, 0, count)
        }
    }

    private companion object {
        const val MAX_BYTES = 5 * 1024 * 1024
        const val MAX_PIXELS = 40_000_000L
        const val MAX_EDGE = 3000
        const val JPEG_QUALITY = 88
        const val BUFFER_BYTES = 16 * 1024
        val ACCEPTED_TYPES = setOf("image/jpeg", "image/png")
    }
}
