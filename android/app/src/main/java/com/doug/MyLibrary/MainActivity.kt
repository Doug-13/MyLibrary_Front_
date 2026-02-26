package com.doug.MyLibrary

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {

  override fun getMainComponentName(): String = "MyLibraryApp"

  override fun onCreate(savedInstanceState: Bundle?) {
    // ✅ Required for react-native-screens (especially on Android 14+ / New Arch)
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    // ✅ Use null to avoid restoring a previous state that can crash with fragments
    super.onCreate(null)
  }

  override fun createReactActivityDelegate() =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
