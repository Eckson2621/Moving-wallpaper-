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
import android.widget.TextView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(32, 40, 32, 40)
            setBackgroundColor(Color.rgb(16, 13, 28))
        }
        val title = TextView(this).apply {
            text = "✦ MAMU"
            textSize = 34f
            setTextColor(Color.rgb(232, 208, 250))
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "Moving Wallpapers · African Stories"
            textSize = 15f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 18, 0, 30)
        }
        val info = TextView(this).apply {
            text = "Chagua MAMU kwenye mfumo wa Android ili kuweka live wallpaper. Mandhari yanatakiwa yawe video inayojirudia, si picha tuli."
            textSize = 14f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 30)
        }
        val choose = Button(this).apply {
            text = "Chagua MAMU Live Wallpaper"
            setOnClickListener {
                val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                    putExtra(
                        WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                        ComponentName(this@MainActivity, MamuWallpaperService::class.java)
                    )
                }
                startActivity(intent)
            }
        }
        root.addView(title)
        root.addView(subtitle)
        root.addView(info)
        root.addView(choose)
        setContentView(root)
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try { MamuSupabase.startTrial(applicationContext) } catch (_: Exception) { }
            try {
                MamuSupabase.firstPublishedMotionUrl()?.let { MamuWallpaperService.setMotionUrl(applicationContext, it) }
            } catch (_: Exception) {
                // Keep the animated native fallback available if the catalogue or signed-media service is unavailable.
            }
        }
    }
}
