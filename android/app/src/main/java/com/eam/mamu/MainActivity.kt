package com.eam.mamu

import android.app.Activity
import android.Manifest
import android.content.pm.PackageManager
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.setGeolocationEnabled(true)
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            addJavascriptInterface(AndroidBridge(), "MamuNative")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.scheme == "https" && uri.host == APP_HOST) return false
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        true
                    }
                }

                override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: android.webkit.WebResourceError?) {
                    super.onReceivedError(view, request, error)
                    if (request?.isForMainFrame == true) {
                        view?.loadDataWithBaseURL(
                            "https://$APP_HOST",
                            offlinePage(),
                            "text/html",
                            "UTF-8",
                            null
                        )
                    }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: GeolocationPermissions.Callback?) {
                    if (origin.isNullOrBlank() || callback == null) return
                    if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                        callback.invoke(origin, true, false)
                    } else {
                        pendingGeoOrigin = origin
                        pendingGeoCallback = callback
                        requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), REQUEST_LOCATION)
                    }
                }

                override fun onGeolocationPermissionsHidePrompt() {
                    pendingGeoCallback = null
                    pendingGeoOrigin = null
                }
            }
            loadUrl(APP_URL)
        }
        setContentView(webView)
    }

    @Deprecated("Deprecated in Android 13; retained for device compatibility")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_LOCATION) {
            val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
            val origin = pendingGeoOrigin
            val callback = pendingGeoCallback
            if (origin != null && callback != null) callback.invoke(origin, granted, false)
            pendingGeoCallback = null
            pendingGeoOrigin = null
        }
    }

    private fun offlinePage(): String = """
        <!doctype html><html lang="sw"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>MAMU</title><body style="margin:0;background:#100d1c;color:#fff;font:16px Arial;display:grid;min-height:100vh;place-items:center;text-align:center">
        <main style="max-width:340px;padding:28px"><h1 style="color:#d8a9ff">✦ MAMU</h1>
        <p>Imeshindikana kuunganisha MAMU. Kagua intaneti kisha jaribu tena.</p>
        <button onclick="location.href='https://$APP_HOST'" style="padding:13px 22px;border:0;border-radius:12px;background:linear-gradient(120deg,#7c3aed,#2563eb,#db2777);color:white;font-weight:bold">Jaribu tena</button>
        </main></body></html>
    """

    private fun openWallpaperPicker() {
        val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
            putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                ComponentName(this@MainActivity, MamuWallpaperService::class.java)
            )
        }
        startActivity(intent)
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun setAccessToken(accessToken: String?) {
            MamuSupabase.setExternalAccessToken(accessToken)
        }

        @JavascriptInterface
        fun applyWallpaper(wallpaperId: String, motionUrl: String, weatherCondition: String?) {
            if (wallpaperId.isBlank() || motionUrl.isBlank()) return
            val uri = Uri.parse(motionUrl)
            val validMotionUrl = uri.scheme == "https" &&
                uri.host == SUPABASE_HOST &&
                uri.path?.contains("/storage/v1/object/sign/mamu-motion/") == true
            runOnUiThread {
                if (!validMotionUrl) {
                    Toast.makeText(this@MainActivity, "Kiungo cha video si salama au hakipo sahihi.", Toast.LENGTH_LONG).show()
                    return@runOnUiThread
                }
                val safeWeather = weatherCondition?.lowercase()?.takeIf { it in VALID_WEATHER_CONDITIONS } ?: "unknown"
                MamuWallpaperService.setMotionUrl(applicationContext, motionUrl, wallpaperId, safeWeather)
                Toast.makeText(this@MainActivity, "Thibitisha MAMU kwenye Android Live Wallpaper Picker.", Toast.LENGTH_LONG).show()
                openWallpaperPicker()
            }
        }

        @JavascriptInterface
        fun applyStaticWallpaper(wallpaperId: String, imageUrl: String) {
            if (wallpaperId.isBlank() || imageUrl.isBlank()) return
            val uri = Uri.parse(imageUrl)
            val validImageUrl = uri.scheme == "https" &&
                uri.host == SUPABASE_HOST &&
                uri.path?.contains("/storage/v1/object/public/mamu-posters/") == true
            runOnUiThread {
                if (!validImageUrl) {
                    Toast.makeText(this@MainActivity, "Kiungo cha picha si salama au hakipo sahihi.", Toast.LENGTH_LONG).show()
                    return@runOnUiThread
                }
                MamuWallpaperService.setImageUrl(applicationContext, imageUrl, wallpaperId)
                Toast.makeText(this@MainActivity, "Thibitisha picha ya MAMU kwenye Android Live Wallpaper Picker.", Toast.LENGTH_LONG).show()
                openWallpaperPicker()
            }
        }

        @JavascriptInterface
        fun openSystemWallpaperPicker() {
            runOnUiThread { openWallpaperPicker() }
        }
    }

    @Deprecated("Deprecated in Android 13; retained for device compatibility")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.stopLoading()
            webView.removeJavascriptInterface("MamuNative")
            webView.destroy()
        }
        super.onDestroy()
    }

    companion object {
        private const val REQUEST_LOCATION = 702
        private const val SUPABASE_HOST = "atxnwuwdvpkatewpgzft.supabase.co"
        private const val APP_HOST = "mamu.eckson.workers.dev"
        private const val APP_URL = "https://mamu.eckson.workers.dev"
        private val VALID_WEATHER_CONDITIONS = setOf("clear", "cloudy", "rain", "storm", "fog", "unknown")
    }
}
