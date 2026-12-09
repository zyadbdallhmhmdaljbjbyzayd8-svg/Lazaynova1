package com.lazaynova.app

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val LZ_ATTACH_MAX_CHARS = 4000

private fun lzReadText(context: Context, uri: Uri): String? {
    return try {
        context.contentResolver.openInputStream(uri)?.use { stream ->
            val limit = LZ_ATTACH_MAX_CHARS * 4
            val out = java.io.ByteArrayOutputStream()
            val buf = ByteArray(8192)
            var total = 0
            while (total < limit) {
                val n = stream.read(buf, 0, minOf(buf.size, limit - total))
                if (n < 0) break
                out.write(buf, 0, n)
                total += n
            }
            val text = out.toString("UTF-8")
            if (text.indexOf('\u0000') >= 0) null else text.take(LZ_ATTACH_MAX_CHARS)
        }
    } catch (_: Exception) {
        null
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainDashboardScreen(
    state: MainChatUiState,
    accountEmail: String?,
    onSelectTool: (LazaynovaEngine) -> Unit,
    onSendMessage: (String) -> Unit,
    onRetryConnection: () -> Unit,
    onDismissError: () -> Unit,
    onNewChat: () -> Unit,
    onSelectConversation: (String) -> Unit,
    onToggleLanguage: () -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val isAr = state.language == AppLanguage.AR
    val dir = if (isAr) LayoutDirection.Rtl else LayoutDirection.Ltr
    val systemDark = isSystemInDarkTheme()
    var dark by rememberSaveable { mutableStateOf(systemDark) }
    var input by rememberSaveable { mutableStateOf("") }
    var search by rememberSaveable { mutableStateOf("") }
    var showTools by remember { mutableStateOf(false) }
    var showAccount by remember { mutableStateOf(false) }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val listState = rememberLazyListState()

    fun tr(ar: String, en: String): String = if (isAr) ar else en
    fun toast(message: String) {
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
    }
    fun soon() {
        toast(tr("هذه الميزة قيد البناء ولم تُفعَّل بعد.", "This feature is not built yet."))
    }
    fun closeDrawer() {
        scope.launch { drawerState.close() }
    }

    val speechLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
            if (!spoken.isNullOrBlank()) {
                input = if (input.isBlank()) spoken else input.trimEnd() + " " + spoken
            }
        }
    }

    val fileLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val text = withContext(Dispatchers.IO) { lzReadText(context, uri) }
                if (text.isNullOrBlank()) {
                    toast(tr("تعذّرت قراءة الملف. المدعوم: الملفات النصية فقط.", "Couldn't read the file. Text files only."))
                } else {
                    input = if (input.isBlank()) text else input.trimEnd() + "\n\n" + text
                }
            }
        }
    }

    fun startVoice() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, if (isAr) "ar-SA" else "en-US")
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, tr("تحدّث الآن", "Speak now"))
        try {
            speechLauncher.launch(intent)
        } catch (_: Exception) {
            toast(tr("خدمة التعرف على الصوت غير متوفرة على هذا الجهاز.", "Speech recognition isn't available on this device."))
        }
    }

    fun send() {
        val text = input.trim()
        if (text.isNotEmpty() && !state.isSending) {
            onSendMessage(text)
            input = ""
        }
    }

    fun copyText(text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("LAZAYNOVA", text))
        toast(tr("تم النسخ", "Copied"))
    }

    fun shareText(text: String) {
        val share = Intent(Intent.ACTION_SEND)
        share.type = "text/plain"
        share.putExtra(Intent.EXTRA_TEXT, text)
        try {
            context.startActivity(Intent.createChooser(share, null))
        } catch (_: Exception) {
            toast(tr("تعذّرت المشاركة.", "Sharing failed."))
        }
    }

    LaunchedEffect(state.messages.size, state.isSending) {
        if (state.messages.isNotEmpty()) {
            val count = state.messages.size + (if (state.isSending) 1 else 0)
            listState.animateScrollToItem(count - 1)
        }
    }

    LazaynovaTheme(dark = dark) {
        val p = LocalLzPalette.current
        CompositionLocalProvider(LocalLayoutDirection provides dir) {
            ModalNavigationDrawer(
                drawerState = drawerState,
                drawerContent = {
                    ModalDrawerSheet(
                        drawerContainerColor = p.surface,
                        modifier = Modifier.width(312.dp)
                    ) {
                        LzDrawerContent(
                            p = p,
                            isAr = isAr,
                            state = state,
                            email = accountEmail,
                            search = search,
                            onSearch = { search = it },
                            dark = dark,
                            onToggleTheme = { dark = !dark },
                            onNewChat = {
                                onNewChat()
                                closeDrawer()
                            },
                            onSelectConversation = { id ->
                                onSelectConversation(id)
                                closeDrawer()
                            },
                            onSelectEngine = { engine ->
                                onSelectTool(engine)
                                closeDrawer()
                            },
                            onToggleLanguage = onToggleLanguage,
                            onSoon = { soon() },
                            onLogout = onLogout
                        )
                    }
                }
            ) {
                Column(modifier = Modifier.fillMaxSize().background(p.bg)) {
                    LzTopBar(
                        p = p,
                        onMenu = { scope.launch { drawerState.open() } },
                        onMore = { showAccount = true }
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        LzChip(
                            p = p,
                            text = if (state.backendReachable) tr("متصل", "Connected")
                            else tr("غير متصل — اضغط للمحاولة", "Offline — tap to retry"),
                            onClick = onRetryConnection,
                            dotColor = if (state.backendReachable) p.success else p.danger
                        )
                        LzChip(
                            p = p,
                            text = if (isAr) state.selectedTool.arLabel else state.selectedTool.enLabel,
                            onClick = { showTools = true },
                            icon = Icons.Default.AutoAwesome
                        )
                    }
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        if (state.messages.isEmpty()) {
                            LzWelcome(p = p, isAr = isAr)
                        } else {
                            LazyColumn(
                                state = listState,
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                itemsIndexed(state.messages) { _, m ->
                                    LzMessageBubble(
                                        p = p,
                                        isAr = isAr,
                                        message = m,
                                        onCopy = { copyText(it) },
                                        onShare = { shareText(it) }
                                    )
                                }
                                if (state.isSending) {
                                    item { LzTyping(p = p, isAr = isAr) }
                                }
                            }
                        }
                    }
                    val err = state.errorMessage
                    if (err != null) {
                        Surface(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 4.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = p.danger.copy(alpha = 0.12f)
                        ) {
                            Row(
                                modifier = Modifier.padding(start = 12.dp, end = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(err, color = p.danger, fontSize = 13.sp, modifier = Modifier.weight(1f))
                                IconButton(onClick = onDismissError) {
                                    Icon(Icons.Default.Close, contentDescription = null, tint = p.danger)
                                }
                            }
                        }
                    }
                    LzInputBar(
                        p = p,
                        value = input,
                        onValueChange = { input = it },
                        placeholder = tr(
                            "اسأل Lazaynova (${state.selectedTool.arLabel})…",
                            "Ask Lazaynova (${state.selectedTool.enLabel})…"
                        ),
                        isSending = state.isSending,
                        canSend = input.isNotBlank() && !state.isSending,
                        onSend = { send() },
                        onPlus = { showTools = true },
                        onMic = { startVoice() },
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                    )
                }
            }

            if (showTools) {
                LzToolsSheet(
                    p = p,
                    isAr = isAr,
                    selected = state.selectedTool,
                    onDismiss = { showTools = false },
                    onPickFile = {
                        showTools = false
                        fileLauncher.launch(arrayOf("text/*", "application/json", "application/xml"))
                    },
                    onEngine = { engine ->
                        onSelectTool(engine)
                        showTools = false
                    },
                    onTemplate = { template ->
                        onSelectTool(LazaynovaEngine.CHAT)
                        input = template
                        showTools = false
                    },
                    onSoon = { soon() }
                )
            }
            if (showAccount) {
                LzAccountSheet(
                    p = p,
                    isAr = isAr,
                    state = state,
                    email = accountEmail,
                    dark = dark,
                    onDismiss = { showAccount = false },
                    onRetry = onRetryConnection,
                    onToggleLanguage = onToggleLanguage,
                    onToggleTheme = { dark = !dark },
                    onLogout = {
                        showAccount = false
                        onLogout()
                    }
                )
            }
        }
    }
}
