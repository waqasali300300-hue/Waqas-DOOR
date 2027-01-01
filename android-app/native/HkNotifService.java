package com.hkwooddoors.erp;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Reads WhatsApp notifications (only when the owner turns this on in phone
 * settings) and keeps them on this phone for the app to look at. The app
 * itself keeps only messages about orders or money and drops the rest.
 */
public class HkNotifService extends NotificationListenerService {
  static final String PREFS = "hk_wa_inbox";

  @Override
  public void onNotificationPosted(StatusBarNotification sbn) {
    try {
      String pkg = sbn.getPackageName();
      if (!"com.whatsapp".equals(pkg) && !"com.whatsapp.w4b".equals(pkg)) return;
      Notification n = sbn.getNotification();
      if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
      Bundle ex = n.extras;
      if (ex == null) return;
      CharSequence title = ex.getCharSequence(Notification.EXTRA_TITLE);
      CharSequence text = ex.getCharSequence(Notification.EXTRA_BIG_TEXT);
      if (text == null) text = ex.getCharSequence(Notification.EXTRA_TEXT);
      if (title == null || text == null) return;
      String t = text.toString().trim();
      if (t.isEmpty() || t.matches("^\\d+ new messages?$")) return;
      save(this, pkg, title.toString(), t, sbn.getPostTime());
    } catch (Exception e) {
      // never break the phone's notifications
    }
  }

  static synchronized void save(Context c, String pkg, String title, String text, long time) throws Exception {
    SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    JSONArray arr = new JSONArray(p.getString("q", "[]"));
    for (int i = Math.max(0, arr.length() - 20); i < arr.length(); i++) {
      JSONObject o = arr.getJSONObject(i);
      if (title.equals(o.optString("title")) && text.equals(o.optString("text"))) return;
    }
    JSONObject o = new JSONObject();
    o.put("pkg", pkg);
    o.put("title", title);
    o.put("text", text);
    o.put("time", time);
    arr.put(o);
    while (arr.length() > 300) arr.remove(0);
    p.edit().putString("q", arr.toString()).apply();
    HkNotifPlugin.emit(o);
  }
}
