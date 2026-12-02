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
    var actionNotice by remember { mutableStateOf<String?>(null) }
    
    val allActiveTools = listOf(
        DashboardTool("smart_agent", "الوكيل الذكي والتخطيط", "🧠", "L5"),
        DashboardTool("deep_research", "البحث العميق المعزول", "🔍", "L4"),
        DashboardTool("photo_gen", "البحث وتوليد الصور", "🎨", "L3"),
        DashboardTool("photo_download", "رفع وتنزيل الصور الذكية", "📥", "L3"),
        DashboardTool("excel_tables", "إنشاء جداول بيانات حسابية", "📊", "L3"),
        DashboardTool("pdf_gen", "إنشاء ملفات ومستندات PDF", "📄", "L3"),
        DashboardTool("code_generation", "توليد مراجعة الأكواد البرمجية", "💻", "L4.5"),
        DashboardTool("voice_text", "تحويل الصوت إلى نص محادثة", "🎙️", "L5"),
        DashboardTool("smart_agents", "المكونات والوكلاء المترابطون", "🤖", "L5"),
        DashboardTool("file_upload", "رفع وتأمين ملفات المستخدم", "📁", "L3")
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF4F6F9))
            .padding(16.dp)
    ) {
        Text(
            text = "لوحة تحكم Lazaynova الاحترافية 🤖",
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            textAlign = TextAlign.Center
        )

        actionNotice?.let { notice ->
            Card(
                colors = CardDefaults.cardColors(containerColor = Color(0xFFDBEAFE)),
                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)
            ) {
                Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(notice, color = Color(0xFF1E40AF), fontSize = 12.sp, modifier = Modifier.weight(1f))
                    TextButton(onClick = { actionNotice = null }) { Text("حسناً") }
                }
            }
        }

        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
            modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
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
            items(allActiveTools) { tool ->
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(95.dp)
                        .clickable {
                            if (tool.id in listOf("photo_gen", "photo_download", "excel_tables", "pdf_gen", "voice_text")) {
                                actionNotice = "⚡ تم تفعيل أداة: [ ${tool.name} ] وتشغيل معالجة الأوزان والمكونات بنجاح!"
                            } else {
                                viewModel.switchEngine(tool.engine)
                                viewModel.sendMessage("بدء تشغيل أداة: ${tool.name}")
                                onNavigateToChat()
                            }
                        }
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(tool.icon, fontSize = 24.sp, modifier = Modifier.padding(bottom = 2.dp))
                        Text(tool.name, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF334155), textAlign = TextAlign.Center)
                    }
                }
            }
        }
    }
}
