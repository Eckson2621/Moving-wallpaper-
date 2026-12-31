package com.eam.mamu

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.media.MediaPlayer
import android.service.wallpaper.WallpaperService
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.SurfaceHolder
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.cancel
import java.util.Calendar
import kotlin.math.sin

class MamuWallpaperService : WallpaperService() {
    override fun onCreateEngine(): Engine = MamuEngine()

    inner class MamuEngine : Engine() {
        private val handler = Handler(Looper.getMainLooper())
        private var visibleNow = false
        private var player: MediaPlayer? = null
        private var playerPrepared = false
        private val startedAt = SystemClock.elapsedRealtime()
        private val refreshScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

        private val refreshTask = object : Runnable {
            override fun run() {
                if (!visibleNow) return
                val prefs = this@MamuWallpaperService.getSharedPreferences("mamu_wallpaper", Context.MODE_PRIVATE)
                val selectedId = prefs.getString("wallpaper_id", null)
                val weatherCondition = prefs.getString("weather_condition", "unknown") ?: "unknown"
                if (!selectedId.isNullOrBlank()) {
                    refreshScope.launch {
                        try {
                            val item = MamuSupabase.fetchPublishedWallpapers().firstOrNull { it.id == selectedId }
                            val refreshedUrl = item?.let { MamuSupabase.signedMotionUrl(it, weatherCondition) }
                            if (!refreshedUrl.isNullOrBlank()) {
                                setMotionUrl(applicationContext, refreshedUrl, selectedId, weatherCondition)
                                handler.post { if (visibleNow) loadMotionOrAnimate() }
                            }
                        } catch (_: Exception) { }
                    }
                }
                handler.postDelayed(this, 24L * 60L * 60L * 1000L)
            }
        }

        private val frameTask = object : Runnable {
            override fun run() {
                if (!visibleNow || player != null) return
                drawAnimatedFallback()
                handler.postDelayed(this, 40L)
            }
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            loadMotionOrAnimate()
        }

        override fun onVisibilityChanged(visible: Boolean) {
            visibleNow = visible
            if (visible) {
                handler.removeCallbacks(refreshTask)
                handler.postDelayed(refreshTask, 24L * 60L * 60L * 1000L)
                val current = player
                if (current != null && playerPrepared) {
                    try { if (!current.isPlaying) current.start() } catch (_: IllegalStateException) { loadMotionOrAnimate() }
                } else {
                    loadMotionOrAnimate()
                }
            } else {
                handler.removeCallbacks(refreshTask)
                handler.removeCallbacks(frameTask)
                try { if (player?.isPlaying == true) player?.pause() } catch (_: IllegalStateException) { }
            }
        }

        private fun loadMotionOrAnimate() {
            if (!visibleNow || !surfaceHolder.surface.isValid) return
            val url = getSharedPreferences("mamu_wallpaper", MODE_PRIVATE).getString("motion_url", null)
            if (url.isNullOrBlank()) {
                startFallback()
                return
            }
            releasePlayer()
            try {
                val next = MediaPlayer()
                player = next
                playerPrepared = false
                next.isLooping = true
                next.setVolume(0f, 0f)
                next.setSurface(surfaceHolder.surface)
                next.setDataSource(url)
                next.setOnPreparedListener { prepared ->
                    playerPrepared = true
                    handler.removeCallbacks(frameTask)
                    if (visibleNow) prepared.start()
                }
                next.setOnErrorListener { _, _, _ ->
                    releasePlayer()
                    startFallback()
                    true
                }
                next.prepareAsync()
            } catch (_: Exception) {
                releasePlayer()
                startFallback()
            }
        }

        private fun startFallback() {
            handler.removeCallbacks(frameTask)
            if (visibleNow) handler.post(frameTask)
        }

        private fun drawAnimatedFallback() {
            var canvas: Canvas? = null
            try {
                canvas = surfaceHolder.lockCanvas()
                if (canvas != null) {
                    val width = canvas.width.toFloat()
                    val height = canvas.height.toFloat()
                    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                    val night = hour < 6 || hour >= 19
                    val top = if (night) Color.rgb(7, 12, 35) else Color.rgb(48, 93, 130)
                    val bottom = if (night) Color.rgb(48, 42, 87) else Color.rgb(231, 153, 104)
                    paint.shader = LinearGradient(0f, 0f, 0f, height, top, bottom, Shader.TileMode.CLAMP)
                    canvas.drawRect(0f, 0f, width, height, paint)
                    paint.shader = null

                    val elapsed = (SystemClock.elapsedRealtime() - startedAt) / 1000f
                    val sunX = width * (0.5f + 0.34f * sin(elapsed * 0.12f))
                    val sunY = height * (0.38f + 0.035f * sin(elapsed * 0.19f))
                    paint.color = if (night) Color.rgb(180, 198, 255) else Color.rgb(255, 220, 154)
                    paint.alpha = 225
                    canvas.drawCircle(sunX, sunY, width * 0.075f, paint)
                    if (night) {
                        paint.color = Color.WHITE
                        for (i in 0..34) {
                            paint.alpha = (125 + 100 * sin(elapsed * 1.4f + i * 0.73f)).toInt().coerceIn(25, 225)
                            val starX = width * ((i * 37 % 100) / 100f)
                            val starY = height * ((i * 19 % 56) / 100f)
                            canvas.drawCircle(starX, starY, if (i % 5 == 0) 2.2f else 1.2f, paint)
                        }
                    }

                    paint.color = Color.argb(65, 255, 255, 255)
                    val cloudOffset = (elapsed * 12f) % (width + width * 0.5f)
                    canvas.drawOval(cloudOffset - width * 0.25f, height * 0.22f, cloudOffset + width * 0.12f, height * 0.28f, paint)
                    canvas.drawOval(cloudOffset - width * 0.12f, height * 0.19f, cloudOffset + width * 0.25f, height * 0.27f, paint)

                    val wave = Path().apply {
                        moveTo(0f, height * 0.68f)
                        for (x in 0..40) {
                            val px = width * x / 40f
                            val py = height * 0.68f + 14f * sin((x * 0.35f) + elapsed * 1.3f)
                            lineTo(px, py)
                        }
                        lineTo(width, height)
                        lineTo(0f, height)
                        close()
                    }
                    paint.color = Color.rgb(10, 48, 74)
                    canvas.drawPath(wave, paint)

                    paint.color = Color.argb(120, 255, 218, 164)
                    for (i in 0..5) {
                        val x = (width * (i + 1) / 7f) + 9f * sin(elapsed * 0.7f + i)
                        val y = height * (0.77f + i * 0.025f)
                        canvas.drawOval(x, y, x + width * 0.09f, y + 3f, paint)
                    }
                    paint.color = Color.WHITE
                    paint.textSize = width * 0.035f
                    canvas.drawText("MAMU · MOVING WALLPAPER", width * 0.06f, height * 0.93f, paint)
                }
            } catch (_: Exception) {
                // The system can destroy the wallpaper surface while the device is switching screens.
            } finally {
                if (canvas != null) {
                    try { surfaceHolder.unlockCanvasAndPost(canvas) } catch (_: Exception) { }
                }
            }
        }

        private fun releasePlayer() {
            handler.removeCallbacks(frameTask)
            playerPrepared = false
            try { player?.setOnPreparedListener(null); player?.setOnErrorListener(null); player?.release() } catch (_: Exception) { }
            player = null
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            handler.removeCallbacks(refreshTask)
            handler.removeCallbacks(frameTask)
            releasePlayer()
            super.onSurfaceDestroyed(holder)
        }

        override fun onDestroy() {
            handler.removeCallbacks(refreshTask)
            handler.removeCallbacks(frameTask)
            refreshScope.cancel()
            releasePlayer()
            super.onDestroy()
        }
    }

    companion object {
        fun setMotionUrl(context: Context, url: String, wallpaperId: String? = null, weatherCondition: String = "unknown") {
            context.applicationContext.getSharedPreferences("mamu_wallpaper", Context.MODE_PRIVATE).edit().putString("motion_url", url).putString("wallpaper_id", wallpaperId).putString("weather_condition", weatherCondition).apply()
        }
    }
}
