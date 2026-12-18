package com.ynotv.app

import android.graphics.Color
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  // The app is a single page: Back on the remote means "close / go back" in
  // the UI, not WebView history. See onWebViewCreate.
  override val handleBackNavigation: Boolean = false

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    // The page is transparent (video plays behind it). Without this the
    // WebView paints white until the player starts, a few seconds on older TVs.
    webView.setBackgroundColor(Color.TRANSPARENT)

    // Give the page the remote straight away. Otherwise the first D-pad press
    // after launch only moves Android's focus onto the WebView and is lost.
    webView.isFocusable = true
    webView.isFocusableInTouchMode = true
    webView.requestFocus()

    // Hand Back to the page's spatial navigation (services/tvRemote.ts). If the
    // page isn't ready or doesn't handle it, leave the app like Home would.
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        webView.evaluateJavascript(
          "(window.__ynotvTvBack ? window.__ynotvTvBack() : false)"
        ) { result ->
          if (result != "true") moveTaskToBack(true)
        }
      }
    })
  }
}
