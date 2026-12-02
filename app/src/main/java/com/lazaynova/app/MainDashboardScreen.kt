package com.lazaynova.app

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class DashboardTool(val id: String, val name: String, val icon: String, val engine: String)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainDashboardScreen(viewModel: ChatViewModel, onNavigateToChat: () -> Unit) {
    var inputText by remember { mutableStateOf("") }
    
    val primaryTools = listOf(
        DashboardTool("deep_research", "Deep Research", "🔍", "L4"),
        DashboardTool("guided_learning", "Guided Learning", "📘", "L3"),
        DashboardTool("musical_ai", "Musical AI", "🎵", "L3"),
        DashboardTool("generative_text", "Generative Text", "📝", "L3"),
        DashboardTool("voice_agent", "Voice of Agent", "🗣️", "L5"),
        DashboardTool("smart_agents", "Smart Agents", "🤖", "L5")
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF4F6F9))
            .padding(16.dp)
    ) {
        // الهيدر الترحيبي المستوحى من واجهتك الجديدة
        Text(
            text = "مرحباً بك في Lazaynova 🤖",
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
            textAlign = TextAlign.Center
        )
        Text(
            text = "أنا مساعدك الذكي المستقل، جاهز لمساعدتك في أي شيء تخيله أو تحتاجه.",
            fontSize = 14.sp,
            color = Color(0xFF64748B),
            modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp),
            textAlign = TextAlign.Center
        )

        // شريط الإدخال والاتصال السريع الذكي
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            modifier = Modifier.fillMaxWidth().padding(bottom = 20.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4. Bond),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextField(
                    value = inputText,
                    onValueChange = { inputText = it },
                    placeholder = { Text("اسأل Lazaynova...") },
                    colors = TextFieldDefaults.textFieldColors(
                        containerColor = Color.Transparent,
                        focusedIndicatorColor = Color.Transparent,
                        unfocusedIndicatorColor = Color.Transparent
                    ),
                    modifier = Modifier.weight(1f)
                )
                Button(
                    onClick = {
                        if (inputText.trim().isNotEmpty()) {
                            viewModel.sendMessage(inputText)
                            inputText = ""
                            onNavigateToChat()
                        }
                    },
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF4F46E5))
                ) {
                    Text("إرسال")
                }
            }
        }

        Text(
            text = "لوحة المهام والأدوات الكاملة",
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.padding(bottom = 12.dp)
        )

        // شبكة الأدوات التفاعلية لتفعيل جميع أزرار واجهتك الجديدة بالكامل
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.weight(1f)
        ) {
            items(primaryTools) { tool ->
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(110.dp)
                        .clickable {
                            viewModel.switchEngine(tool.engine)
                            viewModel.sendMessage("تفعيل ميزة وأداة: ${tool.name}")
                            onNavigateToChat()
                        },
                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(tool.icon, fontSize = 28.sp, modifier = Modifier.padding(bottom = 4.dp))
                        Text(
                            text = tool.name,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium,
                            color = Color(0xFF334155),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }
    }
}
