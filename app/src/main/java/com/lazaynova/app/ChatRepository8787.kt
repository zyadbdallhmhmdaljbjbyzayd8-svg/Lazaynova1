package com.lazaynova.app

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

class ChatRepository8787(
    private val apiClient: BackendApiClient8787,
    private val appContext: Context
) {
    fun currentAccountEmail(): String? {
        return AuthSessionManager.load(appContext)?.email
    }

    suspend fun probeBackend(): RepositoryOutcome<String> = withContext(Dispatchers.IO) {
        val res = apiClient.checkHealth()
        if (res.ok) {
            val statusLabel = try {
                val obj = JSONObject(res.rawBody)
                obj.optString("status").ifBlank { obj.optString("platform") }.ifBlank { "OK" }
            } catch (_: Exception) {
                "OK"
            }
            RepositoryOutcome.Success(statusLabel)
        } else {
            RepositoryOutcome.Failure(
                message = res.errorMessage ?: "تعذر الوصول إلى الخادم على المنفذ المحدد",
                statusCode = res.statusCode
            )
        }
    }

    suspend fun fetchConversations(): RepositoryOutcome<List<ConversationSummary>> = withContext(Dispatchers.IO) {
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.listConversations(token)
        if (res.ok) {
            RepositoryOutcome.Success(BackendApiClient8787.parseConversations(res.rawBody))
        } else {
            RepositoryOutcome.Failure(
                message = res.errorMessage ?: "تعذر جلب قائمة المحادثات",
                statusCode = res.statusCode
            )
        }
    }

    suspend fun fetchMessages(conversationId: String): RepositoryOutcome<List<ChatMessageItem>> = withContext(Dispatchers.IO) {
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.getMessages(token, conversationId)
        if (res.ok) {
            RepositoryOutcome.Success(BackendApiClient8787.parseMessages(res.rawBody))
        } else {
            RepositoryOutcome.Failure(
                message = res.errorMessage ?: "تعذر جلب رسائل المحادثة",
                statusCode = res.statusCode
            )
        }
    }

    suspend fun createConversation(engineId: String, title: String? = null): RepositoryOutcome<ConversationSummary> = withContext(Dispatchers.IO) {
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.createConversation(token, engineId, title)
        if (res.ok) {
            try {
                val root = JSONObject(res.rawBody)
                val obj = root.optJSONObject("conversation") ?: root.optJSONObject("data") ?: root
                val id = obj.optString("id")
                if (id.isNotBlank()) {
                    RepositoryOutcome.Success(
                        ConversationSummary(
                            id = id,
                            title = obj.optString("title", title ?: "محادثة جديدة"),
                            engineId = obj.optString("engineId", engineId)
                        )
                    )
                } else {
                    RepositoryOutcome.Failure(
                        message = "لم يُرجِع الخادم معرّف المحادثة",
                        statusCode = res.statusCode
                    )
                }
            } catch (e: Exception) {
                RepositoryOutcome.Failure(
                    message = e.message ?: "خطأ في قراءة بيانات المحادثة الجديدة",
                    statusCode = res.statusCode
                )
            }
        } else {
            RepositoryOutcome.Failure(
                message = res.errorMessage ?: "تعذر إنشاء محادثة جديدة",
                statusCode = res.statusCode
            )
        }
    }

    suspend fun sendMessage(
        message: String,
        engineId: String,
        conversationId: String? = null
    ): RepositoryOutcome<String> = withContext(Dispatchers.IO) {
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.sendChat(
            token = token,
            message = message,
            engineId = engineId,
            conversationId = conversationId
        )
        if (res.ok) {
            try {
                val root = JSONObject(res.rawBody)
                val choiceMsg = root.optJSONArray("choices")
                    ?.optJSONObject(0)
                    ?.optJSONObject("message")
                val replyText = root.optString("reply")
                    .ifBlank { root.optString("response") }
                    .ifBlank { choiceMsg?.optString("content") ?: "" }
                if (replyText.isBlank()) {
                    RepositoryOutcome.Failure(message = "وصل رد فارغ من الخادم", statusCode = res.statusCode)
                } else {
                    RepositoryOutcome.Success(replyText)
                }
            } catch (e: Exception) {
                RepositoryOutcome.Failure(message = e.message ?: "خطأ في تحليل رد الخادم", statusCode = res.statusCode)
            }
        } else {
            RepositoryOutcome.Failure(
                message = res.errorMessage ?: "فشل إرسال الرسالة إلى الخادم",
                statusCode = res.statusCode
            )
        }
    }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        AuthSessionManager.clear(appContext)
    }
}
