package com.ynotv.app

import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  // The app is a single page: Back on the remote means "close / go back" in
  // the UI, not WebView history. See onWebViewCreate.
  override val handleBackNavigation: Boolean = false

  private var webView: WebView? = null
  private val handler = Handler(Looper.getMainLooper())

  // Holding OK: the press is kept back until release, so a long press can do
  // the page's hold action (star a channel) instead of opening the item.
  private var okDown: KeyEvent? = null
  private var okHeld = false
  private val okHoldRunnable = Runnable { onOkHeld() }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView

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

  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    val page = webView ?: return super.dispatchKeyEvent(event)
    when (event.keyCode) {
      // The WebView doesn't pass Stop to the page; hand it over directly.
      KeyEvent.KEYCODE_MEDIA_STOP -> {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
          page.evaluateJavascript("window.__ynotvTvMedia && window.__ynotvTvMedia('MediaStop')", null)
        }
        return true
      }
      KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> {
        // Only the page is held back: with the on-screen keyboard up, OK is its own.
        if (!page.hasFocus()) return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_DOWN) {
          if (event.repeatCount == 0) {
            okDown = KeyEvent(event)
            okHeld = false
            handler.removeCallbacks(okHoldRunnable)
            handler.postDelayed(okHoldRunnable, HOLD_MS)
          }
          return true
        }
        if (event.action == KeyEvent.ACTION_UP) {
          handler.removeCallbacks(okHoldRunnable)
          val down = okDown
          okDown = null
          if (!okHeld && down != null) {
            // A short press: the page gets the whole press now.
            passToPage(down)
            return passToPage(event)
          }
          return true
        }
      }
    }
    return super.dispatchKeyEvent(event)
  }

  private fun onOkHeld() {
    val page = webView ?: return
    val down = okDown ?: return
    okHeld = true
    page.evaluateJavascript("(window.__ynotvTvHold ? window.__ynotvTvHold() : false)") { result ->
      // Nothing to hold here: it was just a slow press.
      if (result != "true") {
        passToPage(down)
        passToPage(KeyEvent.changeAction(down, KeyEvent.ACTION_UP))
      }
    }
  }

  private fun passToPage(event: KeyEvent): Boolean = super.dispatchKeyEvent(event)

  private companion object {
    const val HOLD_MS = 550L
  }
}
