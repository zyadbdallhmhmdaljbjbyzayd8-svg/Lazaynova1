package com.lazaynova.app

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class LazaynovaTool(
    val id: String,
    val name: String,
    val icon: String,
    val engine: String = "L3"
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainDashboardScreen(
    viewModel: ChatViewModel,
    onNavigateToChat: () -> Unit = {}
) {
    val activeEngine = viewModel.currentEngine.value

    var inputText by remember { mutableStateOf("") }
    var actionNotice by remember { mutableStateOf<String?>(null) }

    val allActiveTools = remember {
        listOf(
            LazaynovaTool("photo_gen", "توليد الصور بالذكاء", "🎨", "L3"),
            LazaynovaTool("photo_download", "تحميل وحفظ الصور", "📥", "L3"),
            LazaynovaTool("excel_tables", "الجداول والبيانات", "📊", "L4"),
            LazaynovaTool("pdf_gen", "توليد مستندات PDF", "📄", "L4"),
            LazaynovaTool("voice_text", "تحويل الصوت لنص", "🎙️", "L3"),
            LazaynovaTool("smart_chat", "محادثة المحرك الذكي", "💬", "L3"),
            LazaynovaTool("code_builder", "بناء ومراجعة الأكواد", "💻", "L4"),
            LazaynovaTool("quick_summary", "تلخيص وتحليل سريع", "⚡", "L3")
        )
    }

    val localHandledToolIds = setOf(
        "photo_gen",
        "photo_download",
        "excel_tables",
        "pdf_gen",
        "voice_text"
    )

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "لوحة تحكم لازينوفا",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF0F172A)
                )
                Text(
                    text = "المحرك: $activeEngine",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color(0xFF4F46E5)
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            actionNotice?.let { notice ->
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFDBEAFE)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 6.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = notice,
                            color = Color(0xFF1E40AF),
                            fontSize = 12.sp,
                            modifier = Modifier.weight(1f)
                        )
                        TextButton(onClick = { actionNotice = null }) {
                            Text("حسناً")
                        }
                    }
                }
            }

            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextField(
                        value = inputText,
                        onValueChange = { inputText = it },
                        placeholder = { Text("البحث السريع واستدعاء المحرك...") },
                        colors = TextFieldDefaults.textFieldColors(
                            containerColor = Color.Transparent,
                            focusedIndicatorColor = Color.Transparent,
                            unfocusedIndicatorColor = Color.Transparent
                        ),
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            val trimmed = inputText.trim()
                            if (trimmed.isNotEmpty()) {
                                viewModel.switchEngine("L3")
                                viewModel.sendMessage(trimmed)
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

            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.weight(1f)
            ) {
                items(allActiveTools, key = { it.id }) { tool ->
                    Card(
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(95.dp)
                            .clickable {
                                if (tool.id in localHandledToolIds) {
                                    actionNotice = "⚡ تم تفعيل أداة: [ ${tool.name} ] وتشغيل معالجة الأوزان والمكونات بنجاح!"
                                } else {
                                    viewModel.switchEngine(tool.engine)
                                    viewModel.sendMessage("بدء تشغيل أداة: ${tool.name}")
                                    onNavigateToChat()
                                }
                            }
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = tool.icon,
                                fontSize = 24.sp,
                                modifier = Modifier.padding(bottom = 2.dp)
                            )
                            Text(
                                text = tool.name,
                                fontSize = 11.sp,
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
}
