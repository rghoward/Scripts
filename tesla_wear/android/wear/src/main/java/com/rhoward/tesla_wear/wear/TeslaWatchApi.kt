package com.rhoward.tesla_wear.wear

import android.content.Context
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

/** Direct watch requests use only a revocable watch session, never Tesla credentials. */
object TeslaWatchApi {
    private const val backend = "https://tesla-wear-api-898684921889.us-east4.run.app"

    data class Result(val message: String, val fleetJson: String? = null)

    fun wake(context: Context, vin: String): Result = post(context, "/v1/vehicles/$vin/wake")
    fun refreshStatus(context: Context): Result = post(context, "/v1/vehicles/refresh-status")

    private fun post(context: Context, path: String): Result {
        val session = context.getSharedPreferences("tesla_wear", Context.MODE_PRIVATE)
            .getString("watch_session", null) ?: return Result("Open Tesla Wear on your phone once to finish watch setup.")
        return try {
            val connection = URL(backend + path).openConnection() as HttpURLConnection
            connection.requestMethod = "POST"
            connection.setRequestProperty("Authorization", "Bearer $session")
            connection.connectTimeout = 12_000
            connection.readTimeout = 12_000
            val ok = connection.responseCode in 200..299
            val body = (if (ok) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            connection.disconnect()
            if (ok) {
                val fleet = JSONObject(body).optJSONArray("vehicles")?.toString()
                Result(
                    if (path.endsWith("/wake")) "Waking vehicle…" else "Status refreshed.",
                    fleet,
                )
            } else Result("Tesla could not complete that request.")
        } catch (_: Exception) {
            Result("Couldn't reach Tesla Wear. Try again when the watch is online.")
        }
    }
}
