package com.eam.mamu

import android.content.Context
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.signInAnonymously
import io.github.jan.supabase.functions.Functions
import io.github.jan.supabase.functions.functions
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.storage.Storage
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant
import java.util.UUID

data class WallpaperItem(
    val id: String,
    val title: String,
    val description: String,
    val categoryId: String,
    val assetPath: String?,
    val motionUrl: String?,
    val premium: Boolean
)

object MamuSupabase {
    private const val PROJECT_URL = BuildConfig.SUPABASE_URL
    private const val PUBLISHABLE_KEY = BuildConfig.SUPABASE_PUBLISHABLE_KEY
    @Volatile private var externalAccessToken: String? = null

    fun setExternalAccessToken(token: String?) {
        externalAccessToken = token?.takeIf { it.isNotBlank() && it.length <= 8192 }
    }

    private suspend fun accessToken(): String? {
        val supplied = externalAccessToken
        if (!supplied.isNullOrBlank()) return supplied
        return client.auth.currentSessionOrNull()?.accessToken
    }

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
        try {
            client.functions.invoke(
                function = "track-device",
                body = buildJsonObject {
                    put("platform", "android")
                    put("device_token", token)
                    put("app_version", "0.1.0")
                    put("timezone_name", java.util.TimeZone.getDefault().id)
                }
            )
        } catch (_: Exception) { }
        client.functions.invoke(
            function = "start-trial",
            body = buildJsonObject {
                put("platform", "android")
                put("device_token", token)
                put("app_version", "0.1.0")
            }
        )
    }

    suspend fun fetchCategories(): Map<String, String> {
        val accessToken = accessToken()
        val endpoint = URL("$PROJECT_URL/rest/v1/wallpaper_categories?select=id,name,slug&is_active=eq.true&order=sort_order.asc")
        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            accessToken?.let { setRequestProperty("Authorization", "Bearer $it") }
            setRequestProperty("Accept", "application/json")
        }
        val rows = JSONArray(connection.inputStream.bufferedReader().use { it.readText() })
        connection.disconnect()
        return (0 until rows.length()).associate { index ->
            val row = rows.getJSONObject(index)
            row.getString("id") to row.optString("name", row.optString("slug"))
        }
    }

    private suspend fun hasProAccess(): Boolean {
        val token = accessToken() ?: return false
        fun isFuture(value: String?): Boolean {
            if (value.isNullOrBlank()) return false
            return try { Instant.parse(value).isAfter(Instant.now()) } catch (_: Exception) { false }
        }
        return try {
            val subscriptionsUrl = URL("$PROJECT_URL/rest/v1/subscriptions?select=plan_code,ends_at,status&status=eq.active&order=created_at.desc&limit=20")
            val subscriptionsConnection = (subscriptionsUrl.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 10_000
                setRequestProperty("apikey", PUBLISHABLE_KEY)
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Accept", "application/json")
            }
            val subscriptions = JSONArray(subscriptionsConnection.inputStream.bufferedReader().use { it.readText() })
            subscriptionsConnection.disconnect()
            val paid = (0 until subscriptions.length()).any { index ->
                val row = subscriptions.getJSONObject(index)
                val plan = row.optString("plan_code")
                val end = if (row.isNull("ends_at")) null else row.optString("ends_at")
                plan == "pro_lifetime" && end.isNullOrBlank() || isFuture(end)
            }
            if (paid) return true

            val profileUrl = URL("$PROJECT_URL/rest/v1/device_profiles?select=trial_ends_at&limit=1")
            val profileConnection = (profileUrl.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 10_000
                setRequestProperty("apikey", PUBLISHABLE_KEY)
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Accept", "application/json")
            }
            val profiles = JSONArray(profileConnection.inputStream.bufferedReader().use { it.readText() })
            profileConnection.disconnect()
            profiles.length() > 0 && isFuture(profiles.getJSONObject(0).optString("trial_ends_at"))
        } catch (_: Exception) {
            false
        }
    }

    suspend fun fetchPublishedWallpapers(): List<WallpaperItem> {
        val token = accessToken() ?: PUBLISHABLE_KEY
        val endpoint = URL("$PROJECT_URL/rest/v1/wallpapers?select=id,title,description,asset_path,motion_url,is_premium,category_id&is_published=eq.true&order=is_premium.asc,sort_order.asc&limit=60")
        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer ${token}")
            setRequestProperty("Accept", "application/json")
        }
        val rows = JSONArray(connection.inputStream.bufferedReader().use { it.readText() })
        connection.disconnect()
        val allItems = (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            WallpaperItem(
                id = row.getString("id"),
                title = row.optString("title", "MAMU Moving Wallpaper"),
                description = row.optString("description", ""),
                categoryId = row.optString("category_id", ""),
                assetPath = if (row.isNull("asset_path")) null else row.optString("asset_path"),
                motionUrl = if (row.isNull("motion_url")) null else row.optString("motion_url"),
                premium = row.optBoolean("is_premium", true)
            )
        }
        if (hasProAccess()) return allItems
        val freeIds = allItems.filter { !it.premium }.take(30).map { it.id }.toSet()
        return allItems.filter { it.premium || it.id in freeIds }
    }

    suspend fun signedMotionUrl(item: WallpaperItem, weatherCondition: String = "unknown"): String? {
        val variantUrl = bestVariantUrl(item.id, weatherCondition)
        if (variantUrl != null) return variantUrl
        item.motionUrl?.takeIf { it.startsWith("https://") }?.let { return it }
        val path = item.assetPath ?: return null
        return signMotionPath(path)
    }

    private suspend fun bestVariantUrl(wallpaperId: String, weatherCondition: String): String? {
        val token = accessToken() ?: PUBLISHABLE_KEY
        val endpoint = URL("$PROJECT_URL/rest/v1/wallpaper_motion_variants?select=asset_path,time_windows,weather_conditions,region_codes,priority&wallpaper_id=eq.$wallpaperId&is_active=eq.true&order=priority.desc")
        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer ${token}")
            setRequestProperty("Accept", "application/json")
        }
        val rows = JSONArray(connection.inputStream.bufferedReader().use { it.readText() })
        connection.disconnect()
        val hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)
        // Keep native Smart Auto boundaries identical to src/lib/wallpaper-engine.ts.
        val daypart = when {
            hour < 6 -> "night"
            hour < 8 -> "sunrise"
            hour < 11 -> "morning"
            hour < 16 -> "noon"
            hour < 19 -> "sunset"
            else -> "night"
        }
        val zone = java.util.TimeZone.getDefault().id
        val region = when {
            zone.contains("Dar_es_Salaam") || zone.contains("Nairobi") || zone.contains("Kampala") ||
                zone.contains("Kigali") || zone.contains("Bujumbura") || zone.contains("Addis_Ababa") ||
                zone.contains("Mogadishu") || zone.contains("Djibouti") || zone.contains("Khartoum") -> "east"
            zone.contains("Lagos") || zone.contains("Accra") || zone.contains("Dakar") ||
                zone.contains("Abidjan") || zone.contains("Bamako") || zone.contains("Lome") ||
                zone.contains("Niamey") || zone.contains("Conakry") -> "west"
            zone.contains("Cairo") || zone.contains("Tunis") || zone.contains("Tripoli") ||
                zone.contains("Algiers") || zone.contains("Casablanca") -> "north"
            zone.contains("Johannesburg") || zone.contains("Windhoek") || zone.contains("Gaborone") ||
                zone.contains("Maputo") || zone.contains("Harare") || zone.contains("Lusaka") -> "south"
            zone.startsWith("Africa/") -> "central"
            else -> null
        }
        fun values(row: JSONObject, key: String): Set<String> {
            val array = row.optJSONArray(key) ?: return emptySet()
            return (0 until array.length()).map { array.optString(it) }.toSet()
        }
        val candidates = (0 until rows.length()).mapNotNull { index ->
            val row = rows.getJSONObject(index)
            val path = row.optString("asset_path")
            if (path.isBlank()) return@mapNotNull null
            val times = values(row, "time_windows")
            val weather = values(row, "weather_conditions")
            val regions = values(row, "region_codes")
            val timeMatch = times.isEmpty() || "any" in times || daypart in times
            val weatherMatch = weather.isEmpty() || "any" in weather || weatherCondition in weather
            val regionMatch = regions.isEmpty() || "any" in regions || (region != null && region in regions)
            if (!timeMatch || !weatherMatch || !regionMatch) return@mapNotNull null
            val score = row.optInt("priority", 0) * 100 + (if (daypart in times) 10 else 0) + (if (region != null && region in regions) 5 else 0)
            path to score
        }.sortedByDescending { it.second }
        for ((path, _) in candidates) {
            val signed = signMotionPath(path)
            if (signed != null) return signed
        }
        return null
    }

    private suspend fun signMotionPath(path: String): String? {
        val token = accessToken() ?: PUBLISHABLE_KEY
        val encodedPath = path.split("/").joinToString("/") { URLEncoder.encode(it, "UTF-8") }
        val signingUrl = URL("$PROJECT_URL/storage/v1/object/sign/mamu-motion/$encodedPath")
        val signing = (signingUrl.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("apikey", PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer ${token}")
            setRequestProperty("Content-Type", "application/json")
        }
        signing.outputStream.use { it.write(JSONObject().put("expiresIn", 604800).toString().toByteArray()) }
        val status = signing.responseCode
        if (status !in 200..299) {
            signing.errorStream?.close()
            signing.disconnect()
            return null
        }
        val response = JSONObject(signing.inputStream.bufferedReader().use { it.readText() })
        signing.disconnect()
        val signed = response.optString("signedURL")
        if (signed.isBlank()) return null
        return if (signed.startsWith("https://")) signed else "$PROJECT_URL/storage/v1$signed"
    }

    suspend fun firstPublishedMotionUrl(): String? {
        val items = fetchPublishedWallpapers()
        for (item in items) {
            val url = try { signedMotionUrl(item) } catch (_: Exception) { null }
            if (url != null) return url
        }
        return null
    }

}
