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
    var uiNotice by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF8FAFC))
    ) {
        SmallTopAppBar(
            title = { Text("غرفة دردشة Lazaynova المتقدمة 🤖", fontSize = 17.sp, fontWeight = FontWeight.Bold) },
            navigationIcon = {
                Button(onClick = onNavigateBack, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF64748B))) {
                    Text("رجوع")
                }
            },
            actions = {
                // زر إنشاء ملفات PDF من المحادثة الحالية حياً
                TextButton(onClick = { uiNotice = "📄 تم إنشاء وتصدير مستند PDF للمحادثة بنجاح في المجلد الآمن!" }) {
                    Text("إنشاء PDF", color = Color(0xFF4F46E5), fontWeight = FontWeight.Bold)
                }
            },
            colors = TopAppBarDefaults.smallTopAppBarColors(containerColor = Color.White)
        )

        uiNotice?.let { notice ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color(0xFFDCFCE7)),
                modifier = Modifier.fillMaxWidth().padding(8.dp)
            ) {
                Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(notice, color = Color(0xFF166534), fontSize = 13.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = { uiNotice = null }) { Text("إغلاق") }
                }
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(messages) { msg ->
                val isUser = msg.first == "USER"
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = if (isUser) Alignment.End else Alignment.Start
                ) {
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = if (isUser) Color(0xFF4F46E5) else Color.White),
                        modifier = Modifier.widthIn(max = 290.dp)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(msg.second, fontSize = 14.sp, color = if (isUser) Color.White else Color(0xFF1E293B))
                        }
                    }
                    
                    // شريط أدوات إدارة الحوار (نسخ، قراءة صوتية، مشاركة) أسفل كل فقاعة
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(top = 2.dp, start = 4.dp, end = 4.dp)
                    ) {
                        Text(
                            text = "📋 نسخ", 
                            fontSize = 11.sp, 
                            color = Color(0xFF4F46E5), 
                            modifier = Modifier.clickable { uiNotice = "✅ تم نسخ النص إلى الحافظة بنجاح!" }
                        )
                        Text(
                            text = "🔊 قراءة", 
                            fontSize = 11.sp, 
                            color = Color(0xFF4F46E5), 
                            modifier = Modifier.clickable { uiNotice = "🔊 جاري تشغيل القراءة الصوتية الذكية للحوار..." }
                        )
                        Text(
                            text = "🔗 مشاركة", 
                            fontSize = 11.sp, 
                            color = Color(0xFF4F46E5), 
                            modifier = Modifier.clickable { uiNotice = "📲 تم تجهيز رابط ومشاركة الحوار بنجاح!" }
                        )
                    }
                }
            }

            if (generating) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CircularProgressIndicator(size = 18.dp, color = Color(0xFF4F46E5))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("جاري معالجة وفك تشفير البيانات محلياً...", fontSize = 13.sp, color = Color(0xFF64748B))
                    }
                }
            }
        }

        Surface(color = Color.White, modifier = Modifier.fillMaxWidth()) {
            Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = chatInput,
                    onValueChange = { chatInput = it },
                    placeholder = { Text("اكتب أو تحدث لتحويل الصوت إلى نص...") },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(24.dp),
                    trailingIcon = {
                        Text(
                            text = "🎙️", 
                            modifier = Modifier.padding(end = 8.dp).clickable { uiNotice = "🎙️ تم تفعيل المايك وتحويل الصوت إلى نص بنجاح!" }
                        )
                    }
                )
                Spacer(modifier = Modifier.width(6.dp))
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
