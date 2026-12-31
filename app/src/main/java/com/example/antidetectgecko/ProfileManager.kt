package com.example.antidetectgecko

import android.content.Context
import org.json.JSONObject
import kotlin.random.Random

class ProfileManager(context: Context) {

    private val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)

    fun loadOrCreate(): DeviceFingerprint {
        val raw = prefs.getString(KEY_ACTIVE_PROFILE, null)
        if (!raw.isNullOrBlank()) {
            try {
                return DeviceFingerprint.fromJson(JSONObject(raw))
            } catch (_: Exception) {
                // fall through to regenerate
            }
        }
        val profile = generateNewRandomProfile()
        save(profile)
        return profile
    }

    fun save(profile: DeviceFingerprint) {
        prefs.edit()
            .putString(KEY_ACTIVE_PROFILE, profile.toJson().toString())
            .apply()
    }

    fun generateNewRandomProfile(): DeviceFingerprint {
        val template = DEVICE_TEMPLATES.random()
        val id = Random.nextInt(1000, 10000).toString()

        return DeviceFingerprint(
            profileId = id,
            deviceName = template.deviceName,
            userAgent = firefoxAndroidUa(135),
            platform = "Linux aarch64",
            hardwareConcurrency = template.hardwareConcurrency,
            deviceMemory = template.deviceMemory,
            screenWidth = template.screenWidth,
            screenHeight = template.screenHeight,
            pixelRatio = template.pixelRatio,
            webglVendor = template.webglVendor,
            webglRenderer = template.webglRenderer,
            canvasSeed = Random.nextDouble(0.1, 1000.0),
            audioSeed = Random.nextDouble(0.1, 1000.0),
            timezone = TIMEZONES.random()
        )
    }

    private fun firefoxAndroidUa(version: Int): String {
        return "Mozilla/5.0 (Android 14; Mobile; rv:$version.0) Gecko/$version.0 Firefox/$version.0"
    }

    private data class DeviceTemplate(
        val deviceName: String,
        val hardwareConcurrency: Int,
        val deviceMemory: Int,
        val screenWidth: Int,
        val screenHeight: Int,
        val pixelRatio: Double,
        val webglVendor: String,
        val webglRenderer: String
    )

    companion object {
        private const val PREF_NAME = "antidetect_prefs"
        private const val KEY_ACTIVE_PROFILE = "active_profile"

        private val TIMEZONES = listOf(
            "Asia/Jakarta",
            "Asia/Tokyo",
            "Asia/Singapore",
            "America/New_York",
            "Europe/London",
            "Europe/Berlin"
        )

        private val DEVICE_TEMPLATES = listOf(
            DeviceTemplate(
                deviceName = "Samsung Galaxy S23 Ultra",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 412,
                screenHeight = 915,
                pixelRatio = 3.5,
                webglVendor = "Qualcomm",
                webglRenderer = "Adreno (TM) 740"
            ),
            DeviceTemplate(
                deviceName = "Google Pixel 8 Pro",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 448,
                screenHeight = 998,
                pixelRatio = 3.0,
                webglVendor = "ARM",
                webglRenderer = "Mali-G715 MC7"
            ),
            DeviceTemplate(
                deviceName = "Xiaomi 13T",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 440,
                screenHeight = 994,
                pixelRatio = 3.0,
                webglVendor = "ARM",
                webglRenderer = "Mali-G610 MC6"
            ),
            DeviceTemplate(
                deviceName = "Poco X6 Pro",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 440,
                screenHeight = 994,
                pixelRatio = 3.0,
                webglVendor = "ARM",
                webglRenderer = "Mali-G615 MC6"
            ),
            DeviceTemplate(
                deviceName = "Samsung Galaxy S24 Ultra",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 412,
                screenHeight = 915,
                pixelRatio = 3.5,
                webglVendor = "Qualcomm",
                webglRenderer = "Adreno (TM) 750"
            ),
            DeviceTemplate(
                deviceName = "Google Pixel 7",
                hardwareConcurrency = 8,
                deviceMemory = 8,
                screenWidth = 412,
                screenHeight = 915,
                pixelRatio = 2.625,
                webglVendor = "ARM",
                webglRenderer = "Mali-G710 MC10"
            )
        )
    }
}
