package com.lazaynova.app

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainChatScreen(viewModel: ChatViewModel, onNavigateBack: () -> Unit) {
    var chatInput by remember { mutableStateOf("") }
    val messages by viewModel.chatMessages
    val generating by viewModel.isGenerating
    val error by viewModel.errorMessage

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF8FAFC))
    ) {
        // شريط التحكم العلوي للمحادثة العازلة
        SmallTopAppBar(
            title = { Text("دردشة Lazaynova AI 🤖", fontSize = 18.sp, fontWeight = FontWeight.Bold) },
            navigationIcon = {
                Button(onClick = onNavigateBack, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF64748B))) {
                    Text("رجوع", color = Color.White)
                }
            },
            colors = TopAppBarDefaults.smallTopAppBarColors(containerColor = Color.White)
        )

        // مساحة عرض الفقاعات الحوارية التفاعلية للـ L3 v14
        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(messages) { msg ->
                val isUser = msg.first == "USER"
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start
                ) {
                    Card(
                        shape = RoundedCornerShape(
                            topStart = 16.dp,
                            topEnd = 16.dp,
                            bottomStart = if (isUser) 16.dp else 0.dp,
                            bottomEnd = if (isUser) 0.dp else 16.dp
                        ),
                        colors = CardDefaults.cardColors(
                            containerColor = if (isUser) Color(0xFF4F46E5) else Color.White
                        ),
                        modifier = Modifier.widthIn(max = 280.dp),
                        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = if (isUser) "أنت" else "Lazaynova Core",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (isUser) Color(0xFFC7D2FE) else Color(0xFF64748B),
                                modifier = Modifier.padding(bottom = 2.dp)
                            )
                            Text(
                                text = msg.second,
                                fontSize = 14.sp,
                                color = if (isUser) Color.White else Color(0xFF1E293B)
                            )
                        }
                    }
                }
            }

            // إظهار مؤشر المعالجة التفاعلي اللحظي في أسفل القائمة الحوارية
            if (generating) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.Start,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CircularProgressIndicator(size = 20.dp, color = Color(0xFF4F46E5), strokeWidth = 2.dp)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("جاري تفكيك ومعالجة الأوزان محلياً...", fontSize = 13.sp, color = Color(0xFF64748B))
                    }
                }
            }

            // عرض تنبيه الأخطاء إن وجدت بشكل آمن ونظيف لمنع انهيار الـ UI
            error?.let { errText ->
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFFEE2E2)),
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)
                    ) {
                        Text(errText, color = Color(0xFF991B1B), fontSize = 13.sp, modifier = Modifier.padding(10.dp))
                    }
                }
            }
        }

        // لوحة كتابة ودفع المدخلات وتفعيل إرسال الحزم
        Surface(
            color = Color.White,
            elevation = 8.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = chatInput,
                    onValueChange = { chatInput = it },
                    placeholder = { Text("اكتب رسالتك هنا...") },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(24.dp),
                    maxLines = 3
                )
                Spacer(modifier = Modifier.width(8.dp))
                Button(
                    onClick = {
                        if (chatInput.trim().isNotEmpty() && !generating) {
                            viewModel.sendMessage(chatInput)
                            chatInput = ""
                        }
                    },
                    enabled = chatInput.trim().isNotEmpty() && !generating,
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF4F46E5))
                ) {
                    Text("إرسال")
                }
            }
        }
    }
}
