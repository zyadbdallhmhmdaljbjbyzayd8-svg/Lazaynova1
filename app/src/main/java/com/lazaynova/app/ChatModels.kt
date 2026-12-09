package com.lazaynova.app

enum class LazaynovaEngine(val id: String, val arLabel: String, val enLabel: String) {
    CHAT("chat", "محرك المحادثة", "Chat Engine"),
    RESEARCH("research", "محرك البحث", "Research Engine"),
    CODING("coding", "محرك البرمجة", "Coding Engine"),
    DOCUMENTS("documents", "محرك المستندات", "Documents Engine")
}

enum class AppLanguage(val code: String) {
    AR("ar"),
    EN("en")
}

data class ChatMessageItem(
    val id: String,
    val role: String,
    val content: String,
    val engineName: String? = null,
    val latencyMs: Long? = null,
    val isError: Boolean = false
)

data class ConversationSummary(
    val id: String,
    val title: String,
    val engineId: String = "chat"
)

data class BackendRuntimeConfig(
    val baseUrl: String = BuildConfig.API_BASE_URL,
    val requestTimeoutSec: Long = 45L
)

data class MainChatUiState(
    val baseUrl: String = BuildConfig.API_BASE_URL,
    val backendReachable: Boolean = false,
    val backendStatusText: String? = null,
    val activeEngineId: String = "chat",
    val selectedTool: LazaynovaEngine = LazaynovaEngine.CHAT,
    val language: AppLanguage = AppLanguage.AR,
    val isSending: Boolean = false,
    val errorMessage: String? = null,
    val conversations: List<ConversationSummary> = emptyList(),
    val activeConversationId: String? = null,
    val messages: List<ChatMessageItem> = emptyList()
)

sealed class RepositoryOutcome<out T> {
    data class Success<out T>(val data: T) : RepositoryOutcome<T>()
    data class Failure(val message: String, val statusCode: Int = -1) : RepositoryOutcome<Nothing>()
}

data class ChatReplyPayload(
    val replyText: String,
    val conversationId: String? = null,
    val modelName: String? = null,
    val latencyMs: Long? = null
)
