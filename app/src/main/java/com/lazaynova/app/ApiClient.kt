package com.lazaynova.app

import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.MediaType.Companion.toMediaType
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

class ApiClient(private val tokenStore: SecureTokenStore) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(130, TimeUnit.SECONDS)
        .build()

    private val baseUrl = "http://127.0.0.1:8788"
    private val mediaType = "application/json; charset=utf-8".toMediaType()

    fun sendChatMessage(message: String, engine: String, onSuccess: (String) -> Unit, onError: (String) -> Unit) {
        val userId = tokenStore.getUserId() ?: "default_android_user"
        val token = tokenStore.getAuthToken()

        val json = JSONObject().apply {
            put("message", message)
            put("engine", engine)
        }

        val body = json.toString().toRequestBody(mediaType)
        val request = Request.Builder()
            .url("$baseUrl/api/chat")
            .post(body)
            .addHeader("Content-Type", "application/json")
            .addHeader("X-User-Id", userId)
            .apply {
                if (token != null) {
                    addHeader("Authorization", "Bearer $token")
                }
            }
            .build()

        client.newCall(request).enqueue(object : okhttp3.Callback {
            override fun onFailure(call: okhttp3.Call, e: IOException) {
                Log.e("LAZAYNOVA_API", "Network failure: ${e.message}")
                onError("فشل الاتصال بالخادم المحلي. تأكد من تشغيل البوابة.")
            }

            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) {
                val rawBody = response.body?.string()
                if (response.isSuccessful && rawBody != null) {
                    try {
                        val resJson = JSONObject(rawBody)
                        onSuccess(resJson.optString("response", "لم يتم تلقي استجابة صالحة."))
                    } catch (e: Exception) {
                        onError("خطأ في معالجة حزمة البيانات.")
                    }
                } else {
                    onError("خطأ في المحرك المحلي: كود (${response.code})")
                }
            }
        })
    }
}
