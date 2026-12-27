package com.novalinegames.dripdash

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import androidx.lifecycle.lifecycleScope
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Drip Dash para Android.
 * La app abre el juego publicado en GitHub Pages dentro de un WebView,
 * así cada versión nueva del juego llega sola sin subir otra app a Google Play.
 * El puente "DDNative" le da al juego: inicio de sesión con Google nativo
 * y anuncios con premio de AdMob.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val GAME_URL = "https://misterleoapps.github.io/dripdash/"
        const val GAME_HOST = "misterleoapps.github.io"
        const val GAME_PATH = "/dripdash"
        // Copia de sin-conexion.html: sale si no hay internet y el juego nunca se había abierto
        const val OFFLINE_URL = "file:///android_asset/sin-conexion.html"
    }

    private lateinit var web: WebView
    private lateinit var credentials: CredentialManager

    @Volatile private var rewarded: RewardedAd? = null
    private var rewardedUnit: String? = null
    private var adLoading = false
    private var adWaiting = false

    private var pendingMic: PermissionRequest? = null
    private val micPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
            pendingMic?.let { if (ok) it.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else it.deny() }
            pendingMic = null
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        credentials = CredentialManager.create(this)

        // Pantalla completa (sin barras) y pantalla siempre encendida mientras juega
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0B0618"))
        setContentView(web)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString DripDashApp/${appVersion()}"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        web.addJavascriptInterface(Bridge(), "DDNative")

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                if (isGame(req.url)) return false
                // Cualquier otro enlace (TikTok, YouTube, etc.) se abre fuera de la app
                try { startActivity(Intent(Intent.ACTION_VIEW, req.url)) } catch (_: Exception) {}
                return true
            }

            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: WebResourceError) {
                // Sin internet: nuestra pantalla en vez de la página de error de Android
                if (req.isForMainFrame && isGame(req.url)) view.loadUrl(OFFLINE_URL)
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate() // si el motor del juego se cae, se vuelve a abrir solo
                return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                val wantsMic = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (!wantsMic || request.origin.host != GAME_HOST) { request.deny(); return }
                if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                } else {
                    pendingMic?.deny()
                    pendingMic = request
                    micPermission.launch(Manifest.permission.RECORD_AUDIO)
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // El juego decide si el botón "atrás" cierra una pantalla; si no, la app se minimiza
                web.evaluateJavascript("(function(){try{return window.ddBack&&window.ddBack()?1:0}catch(e){return 0}})()") { r ->
                    if (r != "1") moveTaskToBack(true)
                }
            }
        })

        Thread { MobileAds.initialize(this) {} }.start()

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(GAME_URL)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onPause() { web.onPause(); super.onPause() }
    override fun onResume() {
        super.onResume()
        web.onResume()
        WindowInsetsControllerCompat(window, window.decorView).hide(WindowInsetsCompat.Type.systemBars())
    }
    override fun onDestroy() { web.destroy(); super.onDestroy() }

    // ---------- utilidades ----------
    private fun isGame(u: Uri?): Boolean =
        u != null && u.scheme == "https" && u.host == GAME_HOST && (u.path ?: "").startsWith(GAME_PATH)

    private fun trusted(): Boolean = isGame(web.url?.let { Uri.parse(it) })

    private fun appVersion(): String =
        try { packageManager.getPackageInfo(packageName, 0).versionName ?: "1" } catch (_: Exception) { "1" }

    private fun js(code: String) = runOnUiThread { web.evaluateJavascript(code, null) }

    // ---------- Inicio de sesión con Google ----------
    private fun googleSignIn(webClientId: String) {
        lifecycleScope.launch {
            try {
                val option = GetSignInWithGoogleOption.Builder(webClientId).build()
                val req = GetCredentialRequest.Builder().addCredentialOption(option).build()
                val cred = credentials.getCredential(this@MainActivity, req).credential
                if (cred is CustomCredential && cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
                    js("window.ddNativeLogin&&window.ddNativeLogin(${JSONObject.quote(token)})")
                } else loginError("tipo")
            } catch (e: GetCredentialCancellationException) {
                loginError("cancel " + (e.message ?: ""))
            } catch (e: NoCredentialException) {
                loginError("nocuenta")
            } catch (e: GetCredentialException) {
                loginError(e.type + " " + (e.message ?: ""))
            } catch (e: Exception) {
                loginError(e.javaClass.simpleName + " " + (e.message ?: ""))
            }
        }
    }

    private fun loginError(code: String) =
        js("window.ddNativeLoginErr&&window.ddNativeLoginErr(${JSONObject.quote(code)})")

    // ---------- Anuncios con premio ----------
    private fun loadAd(unit: String) {
        if (adLoading) return
        adLoading = true
        RewardedAd.load(this, unit, AdRequest.Builder().build(), object : RewardedAdLoadCallback() {
            override fun onAdLoaded(ad: RewardedAd) {
                adLoading = false; rewarded = ad; rewardedUnit = unit
                if (adWaiting) { adWaiting = false; presentAd(unit) }
            }
            override fun onAdFailedToLoad(err: LoadAdError) {
                adLoading = false; rewarded = null
                if (adWaiting) { adWaiting = false; adResult("fail") }
            }
        })
    }

    private fun showAd(unit: String) {
        if (rewarded != null && rewardedUnit == unit) presentAd(unit)
        else { adWaiting = true; loadAd(unit) }
    }

    private fun presentAd(unit: String) {
        val ad = rewarded ?: run { adResult("fail"); return }
        rewarded = null
        var earned = false
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                adResult(if (earned) "ok" else "skip"); loadAd(unit)
            }
            override fun onAdFailedToShowFullScreenContent(e: AdError) {
                adResult("fail"); loadAd(unit)
            }
        }
        ad.show(this) { earned = true }
    }

    private fun adResult(r: String) = js("window.ddAdResult&&window.ddAdResult('$r')")

    // ---------- Puente que usa el juego (window.DDNative) ----------
    inner class Bridge {
        @JavascriptInterface fun version(): String = appVersion()

        @JavascriptInterface fun googleSignIn(webClientId: String) =
            runOnUiThread { if (trusted()) this@MainActivity.googleSignIn(webClientId) }

        @JavascriptInterface fun signOut() = runOnUiThread {
            lifecycleScope.launch { runCatching { credentials.clearCredentialState(ClearCredentialStateRequest()) } }
        }

        @JavascriptInterface fun preloadRewarded(unit: String) =
            runOnUiThread { if (trusted() && rewarded == null) loadAd(unit) }

        @JavascriptInterface fun showRewarded(unit: String) =
            runOnUiThread { if (trusted()) showAd(unit) else adResult("fail") }
    }
}
