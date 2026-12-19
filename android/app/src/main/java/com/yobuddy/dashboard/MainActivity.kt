package com.yobuddy.dashboard

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebViewAssetLoader

/**
 * The YoBuddy dashboard as a phone app.
 *
 * It opens the live dashboard on GitHub Pages, so the numbers are always the ones the
 * "Update channel numbers" workflow saved last. Pull down to refresh. With no internet it
 * shows the last copy kept on the phone, or failing that the copy built into the app.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val SITE = "https://limitttt10.github.io/yobuddy-dashboard/"
        private const val SITE_HOST = "limitttt10.github.io"
        private const val SITE_PATH = "/yobuddy-dashboard"
        private const val SAVED_HOST = "appassets.androidplatform.net"
        private const val SAVED = "https://$SAVED_HOST/assets/site/index.html"
        private const val REFRESH_AFTER_MS = 10 * 60 * 1000L
    }

    private lateinit var web: WebView
    private lateinit var swipe: SwipeRefreshLayout
    private lateinit var banner: TextView
    private lateinit var assetLoader: WebViewAssetLoader

    private val started = SystemClock.elapsedRealtime()
    private var firstPageShown = false
    private var showingBuiltIn = false
    private var triedPhoneCopy = false
    private var retriedLive = false
    private var lastLoaded = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        // Keep the splash up until the dashboard has drawn, but never longer than 3 seconds.
        splash.setKeepOnScreenCondition {
            !firstPageShown && SystemClock.elapsedRealtime() - started < 3000
        }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_main)

        val root = findViewById<View>(R.id.root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        WindowInsetsControllerCompat(window, root).apply {
            isAppearanceLightStatusBars = !night
            isAppearanceLightNavigationBars = !night
        }

        banner = findViewById(R.id.banner)
        swipe = findViewById(R.id.swipe)
        web = findViewById(R.id.web)

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(SAVED_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            setSupportZoom(false)
            builtInZoomControls = false
            mediaPlaybackRequiresUserGesture = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.webViewClient = Client()

        swipe.setColorSchemeResources(R.color.yb_red, R.color.yb_purple, R.color.yb_teal)
        // Only pull to refresh when the page is already at the top.
        swipe.setOnChildScrollUpCallback { _, _ -> web.scrollY > 0 }
        swipe.setOnRefreshListener { refresh() }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) {
                    web.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (savedInstanceState != null && web.restoreState(savedInstanceState) != null) {
            lastLoaded = SystemClock.elapsedRealtime()
        } else {
            loadLive()
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        // Coming back to the app after a while: get the latest numbers.
        if (lastLoaded > 0 && SystemClock.elapsedRealtime() - lastLoaded > REFRESH_AFTER_MS) {
            refresh()
        }
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        (web.parent as? android.view.ViewGroup)?.removeView(web)
        web.destroy()
        super.onDestroy()
    }

    private fun isOnline(): Boolean {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return true
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun loadLive() {
        showingBuiltIn = false
        triedPhoneCopy = false
        retriedLive = false
        Log.i("YoBuddy", "Opening the live dashboard, online=${isOnline()}")
        if (isOnline()) {
            web.settings.cacheMode = WebSettings.LOAD_DEFAULT
            showBanner(null)
        } else {
            // Offline: use the copy the phone kept from the last visit.
            triedPhoneCopy = true
            web.settings.cacheMode = WebSettings.LOAD_CACHE_ONLY
            showBanner(getString(R.string.offline_saved))
        }
        web.loadUrl(SITE)
    }

    /** The live page didn't load: try the copy kept on the phone, then the one built in. */
    private fun loadFallback() {
        if (!triedPhoneCopy && !retriedLive && isOnline()) {
            // The network can be slow to wake up; try the live page once more first.
            retriedLive = true
            web.postDelayed({ web.loadUrl(SITE) }, 1500)
        } else if (!triedPhoneCopy) {
            triedPhoneCopy = true
            web.settings.cacheMode = WebSettings.LOAD_CACHE_ONLY
            showBanner(getString(R.string.offline_saved))
            web.loadUrl(SITE)
        } else {
            loadBuiltIn()
        }
    }

    private fun loadBuiltIn() {
        showingBuiltIn = true
        showBanner(getString(R.string.offline_bundled))
        web.loadUrl(SAVED)
    }

    private fun refresh() {
        swipe.isRefreshing = true
        val url = web.url
        if (showingBuiltIn || url == null || !isOurPage(Uri.parse(url))) {
            loadLive()
        } else if (isOnline()) {
            triedPhoneCopy = false
            retriedLive = false
            web.settings.cacheMode = WebSettings.LOAD_DEFAULT
            showBanner(null)
            web.reload()
        } else {
            loadLive()
        }
    }

    private fun showBanner(text: String?) {
        banner.text = text ?: ""
        banner.visibility = if (text == null) View.GONE else View.VISIBLE
    }

    private fun isOurPage(uri: Uri): Boolean =
        (uri.host == SITE_HOST && (uri.path ?: "").startsWith(SITE_PATH)) || uri.host == SAVED_HOST

    private fun openOutside(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: ActivityNotFoundException) {
            // No app can open it; stay on the dashboard.
        }
    }

    private inner class Client : WebViewClient() {

        override fun shouldInterceptRequest(
            view: WebView,
            request: WebResourceRequest
        ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (isOurPage(uri)) return false
            // YouTube, Instagram, TikTok and other links open in their own apps.
            openOutside(uri)
            return true
        }

        override fun onPageFinished(view: WebView, url: String?) {
            super.onPageFinished(view, url)
            Log.i("YoBuddy", "Showing $url")
            firstPageShown = true
            swipe.isRefreshing = false
            lastLoaded = SystemClock.elapsedRealtime()
        }

        override fun onReceivedError(
            view: WebView,
            request: WebResourceRequest,
            error: WebResourceError
        ) {
            Log.w("YoBuddy", "Could not load ${request.url}: ${error.errorCode} ${error.description}")
            if (request.isForMainFrame && !showingBuiltIn) loadFallback()
        }

        override fun onReceivedHttpError(
            view: WebView,
            request: WebResourceRequest,
            errorResponse: WebResourceResponse
        ) {
            if (request.isForMainFrame && !showingBuiltIn && errorResponse.statusCode >= 400) {
                loadFallback()
            }
        }

        override fun onRenderProcessGone(
            view: WebView,
            detail: android.webkit.RenderProcessGoneDetail
        ): Boolean {
            Log.w("YoBuddy", "The page stopped working, crashed=${detail.didCrash()}")
            recreate()
            return true
        }
    }
}
