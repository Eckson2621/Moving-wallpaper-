package com.eam.mamu;

import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;
import java.util.Calendar;
import java.util.Random;

public final class MamuLiveWallpaperService extends WallpaperService {
    @Override public Engine onCreateEngine() { return new MamuEngine(); }

    private final class MamuEngine extends Engine {
        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Random random = new Random(17);
        private final float[] starsX = new float[70];
        private final float[] starsY = new float[70];
        private boolean visible;
        private float phase;
        private int width = 1;
        private int height = 1;
        private final Runnable frame = new Runnable() {
            @Override public void run() {
                drawFrame();
                if (visible) handler.postDelayed(this, 40L);
            }
        };

        MamuEngine() {
            for (int i = 0; i < starsX.length; i++) {
                starsX[i] = random.nextFloat();
                starsY[i] = random.nextFloat() * 0.72f;
            }
        }

        @Override public void onSurfaceChanged(SurfaceHolder holder, int format, int w, int h) {
            super.onSurfaceChanged(holder, format, w, h);
            width = Math.max(1, w); height = Math.max(1, h);
            drawFrame();
        }
        @Override public void onVisibilityChanged(boolean isVisible) {
            visible = isVisible;
            handler.removeCallbacks(frame);
            if (visible) handler.post(frame);
        }
        @Override public void onSurfaceDestroyed(SurfaceHolder holder) {
            visible = false;
            handler.removeCallbacks(frame);
            super.onSurfaceDestroyed(holder);
        }
        @Override public void onDestroy() {
            visible = false;
            handler.removeCallbacks(frame);
            super.onDestroy();
        }

        private void drawFrame() {
            SurfaceHolder holder = getSurfaceHolder();
            Canvas canvas = null;
            try {
                canvas = holder.lockCanvas();
                if (canvas == null) return;
                float hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
                boolean night = hour < 6 || hour >= 19;
                boolean sunset = hour >= 16 && hour < 19;
                int top = night ? 0xFF09152F : sunset ? 0xFF5D3651 : 0xFF4A8CA0;
                int bottom = night ? 0xFF263D65 : sunset ? 0xFFE3A36A : 0xFFF2C77B;
                paint.setShader(new LinearGradient(0, 0, 0, height, top, bottom, Shader.TileMode.CLAMP));
                canvas.drawRect(0, 0, width, height, paint);
                paint.setShader(null);

                phase += 0.012f;
                float sunX = width * (0.50f + 0.22f * (float)Math.sin(phase * 0.22f));
                float sunY = height * (sunset ? 0.48f : night ? 0.28f : 0.34f);
                paint.setColor(night ? 0x99C8D9FF : 0xFFFFE2A1);
                canvas.drawCircle(sunX, sunY, Math.min(width, height) * 0.095f, paint);

                // Slow cloud drift gives the wallpaper continuous motion.
                paint.setColor(0x44FFFFFF);
                for (int i = 0; i < 5; i++) {
                    float x = ((phase * (18 + i * 5) + i * width * 0.27f) % (width + width * 0.35f)) - width * 0.15f;
                    float y = height * (0.16f + i * 0.055f);
                    canvas.drawOval(x, y, x + width * 0.28f, y + height * 0.045f, paint);
                }

                if (night) {
                    paint.setColor(0xFFEAF2FF);
                    for (int i = 0; i < starsX.length; i++) {
                        float twinkle = 1.2f + 1.2f * (float)Math.abs(Math.sin(phase + i));
                        canvas.drawCircle(starsX[i] * width, starsY[i] * height, twinkle, paint);
                    }
                }

                // African horizon / savanna silhouette with a moving foreground shimmer.
                paint.setColor(0xFF172B2B);
                canvas.drawOval(-width * 0.25f, height * 0.69f, width * 0.68f, height * 1.15f, paint);
                canvas.drawOval(width * 0.32f, height * 0.66f, width * 1.2f, height * 1.18f, paint);
                paint.setColor(0xFF0B1D27);
                canvas.drawRect(0, height * 0.84f, width, height, paint);
                paint.setColor(0x334DE1D2);
                float shimmer = (phase * 0.08f) % 1f;
                canvas.drawRect(shimmer * width, height * 0.87f, Math.min(width, shimmer * width + width * 0.18f), height * 0.89f, paint);
            } catch (RuntimeException ignored) {
                // Surface may disappear while Android changes wallpaper visibility.
            } finally {
                if (canvas != null) holder.unlockCanvasAndPost(canvas);
            }
        }
    }
}
