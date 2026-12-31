package com.example.antidetectgecko

import android.os.Bundle
import android.util.Log
import androidx.appcompat.app.AppCompatActivity
import com.example.antidetectgecko.databinding.ActivityMainBinding
import org.json.JSONObject
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.WebExtension
import java.io.File

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var runtime: GeckoRuntime
    private lateinit var profileManager: ProfileManager
    private lateinit var currentProfile: DeviceFingerprint

    private var session: GeckoSession? = null
    private var extension: WebExtension? = null
    private var port: WebExtension.Port? = null
    private var currentUrl = "https://abrahamjuliot.github.io/creepjs/"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        profileManager = ProfileManager(this)
        currentProfile = profileManager.loadOrCreate()
        updateProfileLabel()

        // Tulis pref engine agar UA di semua scope (termasuk Worker/SharedWorker)
        // sinkron dengan profil. Semua profil memakai versi engine 135 / Android 14,
        // jadi tidak perlu restart runtime saat tombol Acak ditekan.
        val prefsFile = writeGeckoPrefs()

        val runtimeSettings = GeckoRuntimeSettings.Builder()
            .aboutConfigEnabled(false)
            .configFilePath(prefsFile.absolutePath)
            .build()
        runtime = GeckoRuntime.create(applicationContext, runtimeSettings)

        binding.btnRandom.setOnClickListener {
            currentProfile = profileManager.generateNewRandomProfile()
            profileManager.save(currentProfile)
            updateProfileLabel()

            sendProfileToExtension()
            recreateSession()
        }

        binding.btnCreepjs.setOnClickListener {
            currentUrl = "https://abrahamjuliot.github.io/creepjs/"
            session?.loadUri(currentUrl)
        }

        installExtensionAndStart()
    }

    private fun writeGeckoPrefs(): File {
        val file = File(filesDir, "gecko_prefs.js")
        // general.useragent.override berlaku untuk main page, Worker, SharedWorker,
        // ServiceWorker, dan header HTTP.
        val ua = "Mozilla/5.0 (Android 14; Mobile; rv:135.0) Gecko/135.0 Firefox/135.0"
        file.writeText(
            "user_pref(\"general.useragent.override\", \"$ua\");\n"
        )
        return file
    }

    private fun installExtensionAndStart() {
        runtime.webExtensionController
            .ensureBuiltIn(
                "resource://android/assets/antidetect/",
                "antidetect@custom.local"
            )
            .accept(
                { ext ->
                    extension = ext
                    ext?.setMessageDelegate(
                        object : WebExtension.MessageDelegate {
                            override fun onConnect(port: WebExtension.Port) {
                                this@MainActivity.port = port

                                port.setDelegate(object : WebExtension.PortDelegate {
                                    override fun onPortMessage(
                                        message: Any,
                                        port: WebExtension.Port
                                    ) {
                                        if (message is JSONObject &&
                                            message.optString("type") == "GET_PROFILE"
                                        ) {
                                            sendProfileToExtension()
                                        }
                                    }

                                    override fun onDisconnect(port: WebExtension.Port) {
                                        if (this@MainActivity.port == port) {
                                            this@MainActivity.port = null
                                        }
                                    }
                                })

                                sendProfileToExtension()
                            }

                            override fun onMessage(
                                nativeApp: String,
                                message: Any,
                                sender: WebExtension.MessageSender
                            ): GeckoResult<Any>? {
                                return null
                            }
                        },
                        "fingerprint_bridge"
                    )

                    createSessionAndLoad()
                },
                { error ->
                    Log.e("Antidetect", "Gagal memasang extension", error)
                    createSessionAndLoad()
                }
            )
    }

    private fun createSessionAndLoad() {
        session?.close()

        val settings = GeckoSessionSettings.Builder()
            .contextId("ctx_${currentProfile.profileId}")
            .build()

        val newSession = GeckoSession(settings)
        newSession.open(runtime)
        binding.geckoView.setSession(newSession)

        session = newSession
        newSession.loadUri(currentUrl)
    }

    private fun recreateSession() {
        createSessionAndLoad()
    }

    private fun sendProfileToExtension() {
        val activePort = port ?: return

        val message = JSONObject().apply {
            put("type", "SET_PROFILE")
            put("profile", currentProfile.toJson())
        }

        try {
            activePort.postMessage(message)
        } catch (e: Exception) {
            Log.e("Antidetect", "Gagal mengirim profil ke extension", e)
        }
    }

    private fun updateProfileLabel() {
        binding.tvProfile.text =
            "Aktif: ${currentProfile.deviceName} (ID: #${currentProfile.profileId})"
    }

    override fun onDestroy() {
        session?.close()
        super.onDestroy()
    }
}
