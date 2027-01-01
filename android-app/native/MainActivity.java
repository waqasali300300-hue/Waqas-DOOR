package com.hkwooddoors.erp;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(HkNotifPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
