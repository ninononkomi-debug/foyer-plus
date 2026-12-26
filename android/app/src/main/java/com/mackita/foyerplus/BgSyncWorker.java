package com.mackita.foyerplus;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Toutes les ~15 minutes, même application fermée : demande au serveur ce que le conjoint
 * a ajouté ou modifié dans le foyer, et l'annonce par une notification.
 */
public class BgSyncWorker extends Worker {
    static final String PREF = "orly_bg";
    private static int nextId = 7000;

    public BgSyncWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        String url = sp.getString("url", null), anon = sp.getString("anon", null), secret = sp.getString("secret", null);
        String since = sp.getString("since", null);
        if (url == null || anon == null || secret == null) return Result.success();
        // application ouverte : c'est elle qui affiche les nouveautés
        if (sp.getBoolean("fg", false) && System.currentTimeMillis() - sp.getLong("fgAt", 0) < 20 * 60_000L) return Result.success();
        if (since == null || since.isEmpty()) since = "1970-01-01T00:00:00+00:00";
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url + "/rest/v1/rpc/bg_changes").openConnection();
            con.setRequestMethod("POST");
            con.setDoOutput(true);
            con.setConnectTimeout(20000);
            con.setReadTimeout(30000);
            con.setRequestProperty("apikey", anon);
            con.setRequestProperty("Authorization", "Bearer " + anon);
            con.setRequestProperty("Content-Type", "application/json");
            JSONObject body = new JSONObject();
            body.put("p_secret", secret);
            body.put("p_since", since);
            try (OutputStream os = con.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            if (con.getResponseCode() != 200) return Result.success();
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(con.getInputStream(), StandardCharsets.UTF_8))) {
                String l; while ((l = br.readLine()) != null) sb.append(l);
            }
            JSONArray arr = new JSONArray(sb.toString());
            if (arr.length() == 0) return Result.success();
            List<String> lines = new ArrayList<>();
            String last = since;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject r = arr.getJSONObject(i);
                String ts = r.optString("server_updated_at", last);
                if (ts.compareTo(last) > 0) last = ts;
                String quoi = label(r.optString("module"), r.optJSONObject("data"));
                if (quoi == null) continue;
                String verbe = r.optBoolean("deleted") ? "a supprimé" : r.optString("created_at", "").compareTo(since) > 0 ? "a ajouté" : "a modifié";
                lines.add(r.optString("by_name", "Votre conjoint") + " " + verbe + " " + quoi + ".");
            }
            sp.edit().putString("since", last).apply();
            if (!lines.isEmpty()) show(ctx, lines);
        } catch (Exception e) {
            return Result.success();
        } finally {
            if (con != null) con.disconnect();
        }
        return Result.success();
    }

    private static String money(JSONObject d) {
        long v = Math.round(d.optDouble("montant", 0));
        return String.format(Locale.FRANCE, "%,d", v).replace(' ', ' ').replace(' ', ' ') + " F";
    }
    private static String paren(JSONObject d, String k) {
        String m = d.optString(k, "");
        return m.isEmpty() ? "" : " (" + m + ")";
    }
    static String label(String module, JSONObject d) {
        if (d == null) d = new JSONObject();
        switch (module) {
            case "depense_charge": return "une dépense de " + money(d) + paren(d, "motif");
            case "sortie_libre": return "une dépense sur le reste libre de " + money(d) + paren(d, "motif");
            case "imprevu": return "un imprévu de " + money(d) + paren(d, "motif");
            case "revenu_fixe": return "les salaires et charges du foyer";
            case "loyer_mois": return "le loyer du locataire";
            case "loyer_cfg": return "les réglages du loyer";
            case "epargne_foyer": return "les enveloppes du foyer";
            case "besoin": return "un besoin : " + d.optString("libelle", "");
            case "dette": return "la dette « " + d.optString("personne", "") + " »";
            case "tontine": return "la tontine « " + d.optString("nom", "") + " »";
            case "abonnement": return "l'abonnement « " + d.optString("nom", "") + " »";
            case "tache": return "la tâche « " + d.optString("titre", "") + " »";
            default: return null;
        }
    }

    private static void show(Context ctx, List<String> lines) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel("foyer") == null)
                nm.createNotificationChannel(new NotificationChannel("foyer", "Rappels Orly Gestion", NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent pi = open == null ? null : PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String title = lines.size() == 1 ? "Foyer : nouveauté 🏠" : lines.size() + " nouveautés dans le foyer 🏠";
        NotificationCompat.InboxStyle box = new NotificationCompat.InboxStyle();
        for (int i = Math.max(0, lines.size() - 6); i < lines.size(); i++) box.addLine(lines.get(i));
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, "foyer")
            .setSmallIcon(R.drawable.ic_stat_foyer)
            .setColor(0xFF7B2FBE)
            .setContentTitle(title)
            .setContentText(lines.get(lines.size() - 1))
            .setStyle(lines.size() == 1 ? new NotificationCompat.BigTextStyle().bigText(lines.get(0)) : box)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true);
        if (pi != null) b.setContentIntent(pi);
        try {
            NotificationManagerCompat.from(ctx).notify(nextId++, b.build());
            if (nextId > 7900) nextId = 7000;
        } catch (SecurityException ignored) { }
    }
}
