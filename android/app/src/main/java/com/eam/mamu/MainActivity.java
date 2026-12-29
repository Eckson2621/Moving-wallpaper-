package com.eam.mamu;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(48, 72, 48, 48);
        root.setBackgroundColor(0xFF100D1C);

        TextView title = new TextView(this);
        title.setText("✦ MAMU");
        title.setTextColor(0xFFF5EFFA);
        title.setTextSize(34);
        root.addView(title);

        TextView intro = new TextView(this);
        intro.setText("Moving wallpapers za Afrika. Chagua mandhari hai kisha iruhusu Android kuiweka kwenye Home au Lock Screen.");
        intro.setTextColor(0xFFD9B2FA);
        intro.setTextSize(16);
        intro.setPadding(0, 28, 0, 32);
        root.addView(intro);

        Button choose = new Button(this);
        choose.setText("CHAGUA MAMU LIVE WALLPAPER");
        choose.setOnClickListener(v -> {
            Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(this, MamuLiveWallpaperService.class));
            startActivity(intent);
        });
        root.addView(choose);

        TextView note = new TextView(this);
        note.setText("Hii ni injini ya awali ya motion. Maktaba ya video za Dar, Zanzibar, Serengeti na kanda nyingine itaunganishwa na huduma ya maudhui ya MAMU.");
        note.setTextColor(0xFFB6ACBF);
        note.setTextSize(13);
        note.setPadding(0, 28, 0, 0);
        root.addView(note);
        setContentView(root);
    }
}
