package com.hkwooddoors.erp;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** Lets the app check the WhatsApp notification permission, open its setting, and take what was kept. */
@CapacitorPlugin(name = "HkNotif")
public class HkNotifPlugin extends Plugin {
  static HkNotifPlugin instance;

  @Override
  public void load() {
    instance = this;
  }

  static void emit(JSONObject o) {
    try {
      if (instance != null) instance.notifyListeners("waMessage", JSObject.fromJSONObject(o));
    } catch (Exception e) {
      // the app picks it up on its next look
    }
  }

  @PluginMethod
  public void isEnabled(PluginCall call) {
    Context c = getContext();
    String flat = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
    ComponentName cn = new ComponentName(c, HkNotifService.class);
    boolean on = flat != null && (flat.contains(cn.flattenToString()) || flat.contains(cn.flattenToShortString()));
    boolean has = false;
    try {
      c.getPackageManager().getServiceInfo(cn, 0);
      has = true;
    } catch (Exception e) {
      // this copy of the app has no listener (the plain APK)
    }
    JSObject r = new JSObject();
    r.put("enabled", on && has);
    r.put("available", has);
    call.resolve(r);
  }

  @PluginMethod
  public void openSettings(PluginCall call) {
    Intent i = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    getContext().startActivity(i);
    call.resolve();
  }

  @PluginMethod
  public void takeAll(PluginCall call) {
    SharedPreferences p = getContext().getSharedPreferences(HkNotifService.PREFS, Context.MODE_PRIVATE);
    String q = p.getString("q", "[]");
    p.edit().putString("q", "[]").apply();
    JSObject r = new JSObject();
    try {
      r.put("items", new JSArray(q));
    } catch (Exception e) {
      r.put("items", new JSArray());
    }
    call.resolve(r);
  }
}
