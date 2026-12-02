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
    
    // تجميع وتفعيل كافة الأزرار والمميزات المتقدمة الظاهرة في لقطات الشاشة بالكامل
    val allActiveTools = listOf(
        DashboardTool("smart_agent_executive", "الوكيل الذكي (تفجير - تخطيط)", "🧠", "L5"),
        DashboardTool("deep_research", "البحث المعمق (Deep Research)", "🔍", "L4"),
        DashboardTool("code_generation", "توليد البرمجة والأكواد (Code)", "Code", "L4.5"),
        DashboardTool("musical_ai", "توليد الموسيقى الذكي (Musical AI)", "🎵", "L3"),
        DashboardTool("photo_upload", "رفع وتحليل الصور والاستفسار", "🖼️", "L3"),
        DashboardTool("file_upload", "رفع الملفات والمستندات الذكية", "📁", "L3"),
        DashboardTool("guided_learning", "التعلم الموجه (Guided Learning)", "📘", "L3"),
        DashboardTool("generative_text", "النصوص الإبداعية (Text)", "📝", "L3"),
        DashboardTool("voice_agent", "صوت الوكيل الذكي (Voice)", "🗣️", "L5"),
        DashboardTool("smart_agents", "الوكلاء المترابطون (Smart Agents)", "🤖", "L5")
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF4F6F9))
            .padding(16.dp)
    ) {
        // الهيدر التفاعلي للمشروع المستقل
        Text(
            text = "مرحباً بك في Lazaynova 🤖",
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            textAlign = TextAlign.Center
        )
        Text(
            text = "أنا مساعدك الذكي، جميع أدوات لوحة التحكم مفعّلة ومربوطة بالخادم الآن.",
            fontSize = 13.sp,
            color = Color(0xFF64748B),
            modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp),
            textAlign = TextAlign.Center
        )

        // شريط الاتصال السريع المطور والمحمي
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            modifier = Modifier.fillMaxWidth().padding(bottom = 14.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextField(
                    value = inputText,
                    onValueChange = { inputText = it },
                    placeholder = { Text("اسأل Lazaynova Core...") },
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
                            viewModel.switchEngine("L3")
                            viewModel.sendMessage(inputText)
                            inputText = ""
                            onNavigateToChat()
                        }
                    },
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF4F46E5))
                ) {
                    Text("إرسال", fontSize = 12.sp)
                }
            }
        }

        Text(
            text = "لوحة المهام والأدوات والميزات الكاملة المفعّلة حياً:",
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.padding(bottom = 10.dp)
        )

        // شبكة العرض الموسعة لكافة المميزات المتطابقة مع التصاميم الجديدة
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.weight(1f)
        ) {
            items(allActiveTools) { tool ->
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(100.dp)
                        .clickable {
                            // تغيير وتوجيه المحرك برمجيا وتلقائيا بناء على الأداة المضغوطة لتأمين كفاءة التوليد
                            viewModel.switchEngine(tool.engine)
                            viewModel.sendMessage("بدء تفعيل ميزة: ${tool.name}")
                            onNavigateToChat()
                        },
                    elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(tool.icon, fontSize = 24.sp, modifier = Modifier.padding(bottom = 2.dp))
                        Text(
                            text = tool.name,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFF334155),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }
    }
}
