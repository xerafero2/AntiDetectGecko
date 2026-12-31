package com.example.antidetectgecko

import org.json.JSONObject

data class DeviceFingerprint(
    val profileId: String,
    val deviceName: String,
    val userAgent: String,
    val platform: String,
    val hardwareConcurrency: Int,
    val deviceMemory: Int,
    val screenWidth: Int,
    val screenHeight: Int,
    val pixelRatio: Double,
    val webglVendor: String,
    val webglRenderer: String,
    val canvasSeed: Double,
    val audioSeed: Double,
    val timezone: String
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("profileId", profileId)
        put("deviceName", deviceName)
        put("userAgent", userAgent)
        put("platform", platform)
        put("hardwareConcurrency", hardwareConcurrency)
        put("deviceMemory", deviceMemory)
        put("screenWidth", screenWidth)
        put("screenHeight", screenHeight)
        put("pixelRatio", pixelRatio)
        put("webglVendor", webglVendor)
        put("webglRenderer", webglRenderer)
        put("canvasSeed", canvasSeed)
        put("audioSeed", audioSeed)
        put("timezone", timezone)
    }

    companion object {
        fun fromJson(json: JSONObject): DeviceFingerprint {
            return DeviceFingerprint(
                profileId = json.optString("profileId", "0000"),
                deviceName = json.optString("deviceName", "Unknown Device"),
                userAgent = json.optString(
                    "userAgent",
                    "Mozilla/5.0 (Android 14; Mobile; rv:162.0) Gecko/162.0 Firefox/162.0"
                ),
                platform = json.optString("platform", "Linux aarch64"),
                hardwareConcurrency = json.optInt("hardwareConcurrency", 8),
                deviceMemory = json.optInt("deviceMemory", 8),
                screenWidth = json.optInt("screenWidth", 412),
                screenHeight = json.optInt("screenHeight", 915),
                pixelRatio = json.optDouble("pixelRatio", 3.5),
                webglVendor = json.optString("webglVendor", "Qualcomm"),
                webglRenderer = json.optString("webglRenderer", "Adreno (TM) 740"),
                canvasSeed = json.optDouble("canvasSeed", 123.456),
                audioSeed = json.optDouble("audioSeed", 789.012),
                timezone = json.optString("timezone", "Asia/Jakarta")
            )
        }
    }
}
