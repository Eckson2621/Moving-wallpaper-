package com.eam.mamu

import android.app.Activity
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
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

class MainActivity : Activity() {
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var statusView: TextView
    private lateinit var wallpaperList: LinearLayout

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
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        root.addView(picker)
        setContentView(root)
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
            val signedUrl = try { MamuSupabase.signedMotionUrl(item) } catch (_: Exception) { null }
            withContext(Dispatchers.Main) {
                if (signedUrl == null) {
                    statusView.text = "Video hii inahitaji jaribio au subscription halali, au motion asset haijapatikana."
                } else {
                    MamuWallpaperService.setMotionUrl(applicationContext, signedUrl, item.id)
                    statusView.text = "Video imechaguliwa. Thibitisha MAMU kwenye Android Live Wallpaper Picker."
                    openWallpaperPicker()
                }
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

    override fun onDestroy() {
        ioScope.cancel()
        super.onDestroy()
    }
}
