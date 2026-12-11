package com.lazaynova.app

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class ChatRepository8787(
    private val apiClient: BackendApiClient8787,
    private val appContext: Context
) {
    private val prefs by lazy {
        appContext.getSharedPreferences("lazaynova_local_history", Context.MODE_PRIVATE)
    }

    private fun loadLocalConversations(): MutableList<ConversationSummary> {
        val raw = prefs.getString("conversations_json", "[]") ?: "[]"
        val list = mutableListOf<ConversationSummary>()
        runCatching {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id")
                if (id.isNotBlank()) {
                    list.add(
                        ConversationSummary(
                            id = id,
                            title = o.optString("title", "محادثة"),
                            engineId = o.optString("engineId", "l3")
                        )
                    )
                }
            }
        }
        return list
    }

    private fun saveLocalConversations(list: List<ConversationSummary>) {
        val arr = JSONArray()
        list.forEach { c ->
            arr.put(
                JSONObject()
                    .put("id", c.id)
                    .put("title", c.title)
                    .put("engineId", c.engineId)
            )
        }
        prefs.edit().putString("conversations_json", arr.toString()).apply()
    }

    private fun loadLocalMessages(conversationId: String): MutableList<ChatMessageItem> {
        val raw = prefs.getString("msgs_$conversationId", "[]") ?: "[]"
        val list = mutableListOf<ChatMessageItem>()
        runCatching {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                list.add(
                    ChatMessageItem(
                        id = o.optString("id", UUID.randomUUID().toString()),
                        role = o.optString("role", "user"),
                        content = o.optString("content", "")
                    )
                )
            }
        }
        return list
    }

    private fun appendLocalMessage(conversationId: String, role: String, content: String) {
        if (conversationId.isBlank() || content.isBlank()) return
        val list = loadLocalMessages(conversationId)
        list.add(
            ChatMessageItem(
                id = UUID.randomUUID().toString(),
                role = role,
                content = content
            )
        )
        val arr = JSONArray()
        list.forEach { m ->
            arr.put(
                JSONObject()
                    .put("id", m.id)
                    .put("role", m.role)
                    .put("content", m.content)
            )
        }
        prefs.edit().putString("msgs_$conversationId", arr.toString()).apply()
    }

    private fun sanitizeArabicError(raw: String?, fallback: String): String {
        val cleaned = raw?.trim().orEmpty()
        if (cleaned.isEmpty() || cleaned.startsWith("<!DOCTYPE", ignoreCase = true) || cleaned.startsWith("<html", ignoreCase = true)) {
            return fallback
        }
        return cleaned
    }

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
                message = sanitizeArabicError(res.errorMessage, "تعذر الاتصال بالخادم حالياً"),
                statusCode = res.statusCode
            )
        }
    }

    suspend fun fetchConversations(): RepositoryOutcome<List<ConversationSummary>> = withContext(Dispatchers.IO) {
        val local = loadLocalConversations()
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.listConversations(token)
        if (res.ok) {
            val remote = runCatching { BackendApiClient8787.parseConversations(res.rawBody) }.getOrDefault(emptyList())
            val merged = (remote + local).distinctBy { it.id }
            saveLocalConversations(merged)
            RepositoryOutcome.Success(merged)
        } else if (local.isNotEmpty()) {
            RepositoryOutcome.Success(local)
        } else {
            RepositoryOutcome.Success(emptyList())
        }
    }

    suspend fun fetchMessages(conversationId: String): RepositoryOutcome<List<ChatMessageItem>> = withContext(Dispatchers.IO) {
        val local = loadLocalMessages(conversationId)
        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.getMessages(token, conversationId)
        if (res.ok) {
            val remote = runCatching { BackendApiClient8787.parseMessages(res.rawBody) }.getOrDefault(emptyList())
            if (remote.isNotEmpty()) {
                RepositoryOutcome.Success(remote)
            } else {
                RepositoryOutcome.Success(local)
            }
        } else {
            RepositoryOutcome.Success(local)
        }
    }

    suspend fun createConversation(engineId: String, title: String? = null): RepositoryOutcome<ConversationSummary> = withContext(Dispatchers.IO) {
        val generatedTitle = title?.takeIf { it.isNotBlank() } ?: "محادثة جديدة"
        val fallbackConv = ConversationSummary(
            id = "conv_${UUID.randomUUID().toString().take(8)}",
            title = generatedTitle,
            engineId = engineId
        )
        val currentList = loadLocalConversations().toMutableList()
        currentList.add(0, fallbackConv)
        saveLocalConversations(currentList.distinctBy { it.id })

        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.createConversation(token, engineId, generatedTitle)
        if (res.ok) {
            runCatching {
                val root = JSONObject(res.rawBody)
                val obj = root.optJSONObject("conversation") ?: root.optJSONObject("data") ?: root
                val id = obj.optString("id")
                if (id.isNotBlank()) {
                    val serverConv = ConversationSummary(
                        id = id,
                        title = obj.optString("title", generatedTitle),
                        engineId = obj.optString("engineId", engineId)
                    )
                    val updated = loadLocalConversations().filterNot { it.id == fallbackConv.id }.toMutableList()
                    updated.add(0, serverConv)
                    saveLocalConversations(updated.distinctBy { it.id })
                    return@withContext RepositoryOutcome.Success(serverConv)
                }
            }
        }
        RepositoryOutcome.Success(fallbackConv)
    }

    suspend fun sendMessage(
        message: String,
        engineId: String,
        conversationId: String? = null
    ): RepositoryOutcome<String> = withContext(Dispatchers.IO) {
        val activeConvId = conversationId?.takeIf { it.isNotBlank() } ?: run {
            val created = createConversation(engineId, message.take(28))
            (created as? RepositoryOutcome.Success)?.data?.id ?: "conv_default"
        }
        appendLocalMessage(activeConvId, "user", message)

        val token = AuthSessionManager.getAccessToken()
        val res = apiClient.sendChat(
            token = token,
            message = message,
            engineId = engineId,
            conversationId = activeConvId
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
                if (replyText.isNotBlank()) {
                    appendLocalMessage(activeConvId, "assistant", replyText)
                    return@withContext RepositoryOutcome.Success(replyText)
                }
            } catch (_: Exception) {
            }
        }

        RepositoryOutcome.Failure(
            message = sanitizeArabicError(res.errorMessage, "تعذر إتمام الرد من الخادم حالياً؛ تم حفظ رسالتك في السجل المحلي"),
            statusCode = res.statusCode
        )
    }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        AuthSessionManager.clear(appContext)
    }
}
