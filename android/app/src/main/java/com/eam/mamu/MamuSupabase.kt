package com.eam.mamu

import android.content.Context
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.currentSessionOrNull
import io.github.jan.supabase.auth.signInAnonymously
import io.github.jan.supabase.functions.Functions
import io.github.jan.supabase.functions.invoke
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.storage.Storage
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.UUID

object MamuSupabase {
    private const val PROJECT_URL = BuildConfig.SUPABASE_URL
    private const val PUBLISHABLE_KEY = BuildConfig.SUPABASE_PUBLISHABLE_KEY

    val client by lazy {
        createSupabaseClient(
            supabaseUrl = PROJECT_URL,
            supabaseKey = PUBLISHABLE_KEY
        ) {
            install(Auth)
            install(Postgrest)
            install(Storage)
            install(Functions)
        }
    }

    suspend fun startTrial(context: Context) {
        if (client.auth.currentSessionOrNull() == null) {
            client.auth.signInAnonymously()
        }
        val preferences = context.getSharedPreferences("mamu_device_identity", Context.MODE_PRIVATE)
        val token = preferences.getString("device_token", null) ?: UUID.randomUUID().toString().also {
            preferences.edit().putString("device_token", it).apply()
        }
        client.functions.invoke(
            function = "start-trial",
            body = buildJsonObject {
                put("platform", "android")
                put("device_token", token)
                put("app_version", "0.1.0")
            }
        )
    }

    suspend fun firstPublishedMotionUrl(): String? {
        val session = client.auth.currentSessionOrNull() ?: return null
        val catalogueUrl = URL("$PROJECT_URL/rest/v1/wallpapers?select=asset_path,motion_url&is_published=eq.true&order=sort_order.asc&limit=1")
        val catalogue = (catalogueUrl.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer ${session.accessToken}")
            setRequestProperty("Accept", "application/json")
        }
        val rows = JSONArray(catalogue.inputStream.bufferedReader().use { it.readText() })
        catalogue.disconnect()
        if (rows.length() == 0) return null
        val row = rows.getJSONObject(0)
        if (!row.isNull("motion_url")) {
            row.optString("motion_url").takeIf { it.startsWith("https://") }?.let { return it }
        }
        if (row.isNull("asset_path")) return null

        val path = row.getString("asset_path")
        val encodedPath = path.split("/").joinToString("/") { URLEncoder.encode(it, "UTF-8") }
        val signingUrl = URL("$PROJECT_URL/storage/v1/object/sign/mamu-motion/$encodedPath")
        val signing = (signingUrl.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer ${session.accessToken}")
            setRequestProperty("Content-Type", "application/json")
        }
        signing.outputStream.use { it.write(JSONObject().put("expiresIn", 3600).toString().toByteArray()) }
        val response = JSONObject(signing.inputStream.bufferedReader().use { it.readText() })
        signing.disconnect()
        val signed = response.optString("signedURL")
        if (signed.isBlank()) return null
        return if (signed.startsWith("https://")) signed else "$PROJECT_URL/storage/v1$signed"
    }
}
