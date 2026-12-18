package com.ynotv.app

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Process

/**
 * Runs in its own process (":restart"): ends the app's main process, then
 * opens the app again. Starting the new copy from the main process itself
 * reuses that process and the Rust runtime refuses to start twice.
 */
class RestartActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val mainPid = intent.getIntExtra(EXTRA_MAIN_PID, -1)
    if (mainPid > 0) Process.killProcess(mainPid)
    packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
      startActivity(launch)
    }
    finish()
    Runtime.getRuntime().exit(0)
  }

  companion object {
    const val EXTRA_MAIN_PID = "mainPid"
  }
}
