package com.eam.mamu

import android.app.Activity
import android.Manifest
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.graphics.Color
import android.os.Bundle
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : Activity() {
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var statusView: TextView
    private lateinit var wallpaperList: LinearLayout
    private var weatherCondition: String = "unknown"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 34, 24, 20)
            setBackgroundColor(Color.rgb(16, 13, 28))
        }
        val title = TextView(this).apply {
            text = "✦ MAMU"
            textSize = 30f
            setTextColor(Color.rgb(232, 208, 250))
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "MOVING WALLPAPERS · AFRICAN STORIES"
            textSize = 11f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
            setPadding(0, 8, 0, 20)
        }
        statusView = TextView(this).apply {
            text = "Inaunganisha katalogi ya moving wallpapers..."
            textSize = 12f
            setTextColor(Color.rgb(210, 195, 224))
            setPadding(0, 0, 0, 12)
        }
        val refresh = Button(this).apply {
            text = "Sasisha katalogi"
            setOnClickListener { loadCatalog() }
        }
        val weather = Button(this).apply {
            text = "Washa hali ya hewa ya eneo langu"
            setOnClickListener { requestWeatherAccess() }
        }
        wallpaperList = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this).apply { addView(wallpaperList) }
        val picker = Button(this).apply {
            text = "Fungua Android Live Wallpaper Picker"
            setOnClickListener { openWallpaperPicker() }
        }
        root.addView(title)
        root.addView(subtitle)
        root.addView(statusView)
        root.addView(refresh)
        root.addView(weather)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        root.addView(picker)
        setContentView(root)
        weatherCondition = getSharedPreferences("mamu_wallpaper", MODE_PRIVATE).getString("weather_condition", "unknown") ?: "unknown"
        loadCatalog()
    }

    private fun loadCatalog() {
        statusView.text = "Inapakia moving wallpapers..."
        wallpaperList.removeAllViews()
        ioScope.launch {
            try { MamuSupabase.startTrial(applicationContext) } catch (_: Exception) { }
            try {
                val categories = MamuSupabase.fetchCategories()
                val items = MamuSupabase.fetchPublishedWallpapers()
                withContext(Dispatchers.Main) {
                    wallpaperList.removeAllViews()
                    if (items.isEmpty()) {
                        statusView.text = "Hakuna video iliyochapishwa bado, au anonymous sign-in haijawashwa. Katalogi itaonekana baada ya maudhui ya kwanza kuwekwa."
                    } else {
                        statusView.text = "Chagua video inayosogea. Poster ni preview tu; MAMU itaweka video halisi kupitia Android system picker."
                        var lastCategory = ""
                        items.forEach { item ->
                            val category = categories[item.categoryId] ?: "MAMU"
                            if (category != lastCategory) {
                                val heading = TextView(this@MainActivity).apply {
                                    text = category.uppercase()
                                    textSize = 12f
                                    setTextColor(Color.rgb(216, 180, 245))
                                    setPadding(0, 18, 0, 6)
                                }
                                wallpaperList.addView(heading)
                                lastCategory = category
                            }
                            val choose = Button(this@MainActivity).apply {
                                text = item.title + if (item.premium) "  ·  PREMIUM" else "  ·  FREE"
                                setOnClickListener { chooseWallpaper(item) }
                            }
                            wallpaperList.addView(choose)
                        }
                    }
                }
            } catch (_: Exception) {
                withContext(Dispatchers.Main) {
                    statusView.text = "Imeshindikana kupakia katalogi. Kagua mtandao na uhakikishe Supabase Anonymous Sign-Ins imewashwa."
                }
            }
        }
    }

    private fun chooseWallpaper(item: WallpaperItem) {
        statusView.text = "Inaandaa video ya ${item.title}..."
        ioScope.launch {
            val signedUrl = try { MamuSupabase.signedMotionUrl(item, weatherCondition) } catch (_: Exception) { null }
            withContext(Dispatchers.Main) {
                if (signedUrl == null) {
                    statusView.text = "Video hii inahitaji jaribio au subscription halali, au motion asset haijapatikana."
                } else {
                    MamuWallpaperService.setMotionUrl(applicationContext, signedUrl, item.id, weatherCondition)
                    statusView.text = "Video imechaguliwa. Thibitisha MAMU kwenye Android Live Wallpaper Picker."
                    openWallpaperPicker()
                }
            }
        }
    }

    private fun requestWeatherAccess() {
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), REQUEST_LOCATION)
            return
        }
        obtainLocalWeather()
    }

    @Deprecated("Deprecated in Android API; retained for broad device compatibility")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_LOCATION) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) obtainLocalWeather()
            else statusView.text = "Ruhusa ya eneo imekataliwa. MAMU itaendelea kwa muda na kanda ya kifaa bila hali ya hewa."
        }
    }

    @Suppress("MissingPermission")
    private fun obtainLocalWeather() {
        val manager = getSystemService(LOCATION_SERVICE) as LocationManager
        if (!manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
            statusView.text = "Washa Location kwenye simu ili MAMU ipate hali ya hewa ya eneo lako."
            return
        }
        try {
            val cached = manager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            if (cached != null) {
                loadWeather(cached)
                return
            }
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    manager.removeUpdates(this)
                    loadWeather(location)
                }
                override fun onProviderEnabled(provider: String) {}
                override fun onProviderDisabled(provider: String) {}
                @Deprecated("Deprecated by Android")
                override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            }
            manager.requestSingleUpdate(LocationManager.NETWORK_PROVIDER, listener, Looper.getMainLooper())
            statusView.text = "Inatafuta eneo la karibu kwa ruhusa yako..."
        } catch (_: Exception) {
            statusView.text = "Imeshindikana kupata eneo. MAMU itaendelea kwa muda na kanda ya kifaa."
        }
    }

    private fun loadWeather(location: Location) {
        ioScope.launch {
            val result = try {
                val endpoint = URL("https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=weather_code&timezone=auto")
                val connection = (endpoint.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 12_000
                    readTimeout = 12_000
                }
                val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                connection.disconnect()
                val code = json.optJSONObject("current")?.optInt("weather_code", -1) ?: -1
                when {
                    code in 0..1 -> "clear"
                    code in 2..3 -> "cloudy"
                    code == 45 || code == 48 -> "fog"
                    code in 51..67 || code in 80..82 -> "rain"
                    code in 95..99 -> "storm"
                    code in 71..77 || code in 85..86 -> "cloudy"
                    else -> "unknown"
                }
            } catch (_: Exception) { "unknown" }
            weatherCondition = result
            getSharedPreferences("mamu_wallpaper", MODE_PRIVATE).edit().putString("weather_condition", result).apply()
            withContext(Dispatchers.Main) {
                statusView.text = "Smart Auto: hali ya hewa ya eneo lako ni $result. Variant inayofaa itachaguliwa wakati wallpaper itakaposasishwa."
            }
        }
    }

    private fun openWallpaperPicker() {
        val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
            putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                ComponentName(this@MainActivity, MamuWallpaperService::class.java)
            )
        }
        startActivity(intent)
    }

    companion object { private const val REQUEST_LOCATION = 701 }

    override fun onDestroy() {
        ioScope.cancel()
        super.onDestroy()
    }
}
