package com.lazaynova.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                val context = LocalContext.current
                val tokenStore = remember { SecureTokenStore(context) }
                
                LaunchedEffect(Unit) {
                    tokenStore.saveAuthToken("lazaynova_secure_token_prod_2026")
                    tokenStore.saveUserId("verified_production_user_android")
                }

                val apiClient = remember { ApiClient(tokenStore) }
                val chatViewModel: ChatViewModel = viewModel { ChatViewModel(apiClient) }
                
                var currentScreen by remember { mutableStateOf("dashboard") }

                Scaffold { paddingValues ->
                    if (currentScreen == "dashboard") {
                        MainDashboardScreen(
                            viewModel = chatViewModel,
                            onNavigateToChat = { currentScreen = "chat" }
                        )
                    } else {
                        MainChatScreen(
                            viewModel = chatViewModel,
                            onNavigateBack = { currentScreen = "dashboard" }
                        )
                    }
                }
            }
        }
    }
}
