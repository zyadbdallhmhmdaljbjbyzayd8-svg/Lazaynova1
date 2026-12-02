package com.lazaynova.app

import androidx.lifecycle.ViewModel
import androidx.lifecycle.mutableStateOf

class ChatViewModel(private val apiClient: ApiClient) : ViewModel() {
    var chatMessages = mutableStateOf<List<Pair<String, String>>>(emptyList())
        private set
        
    var currentEngine = mutableStateOf("L3")
    var isGenerating = mutableStateOf(false)
    var errorMessage = mutableStateOf<String?>(null)

    fun switchEngine(engine: String) {
        if (engine in listOf("L3", "L4", "L4.5", "L5", "L6")) {
            currentEngine.value = engine
        }
    }

    fun sendMessage(text: String) {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return

        errorMessage.value = null
        isGenerating.value = true
        
        val currentList = chatMessages.value.toMutableList()
        currentList.add(Pair("USER", trimmed))
        chatMessages.value = currentList

        apiClient.sendChatMessage(
            message = trimmed,
            engine = currentEngine.value,
            onSuccess = { aiResponse ->
                val updatedList = chatMessages.value.toMutableList()
                updatedList.add(Pair("AI", aiResponse))
                chatMessages.value = updatedList
                isGenerating.value = false
            },
            onError = { error ->
                errorMessage.value = error
                isGenerating.value = false
            }
        )
    }
}
