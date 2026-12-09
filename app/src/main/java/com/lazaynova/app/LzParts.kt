package com.lazaynova.app

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
internal fun LzTopBar(p: LzPalette, onMenu: () -> Unit, onMore: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(onClick = onMenu) {
            Icon(Icons.Default.Menu, contentDescription = null, tint = p.text)
        }
        Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = p.accent2, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text("Lazaynova", color = p.text, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
        }
        IconButton(onClick = onMore) {
            Icon(Icons.Default.MoreHoriz, contentDescription = null, tint = p.text)
        }
    }
}

@Composable
internal fun LzChip(
    p: LzPalette,
    text: String,
    onClick: () -> Unit,
    dotColor: Color? = null,
    icon: ImageVector? = null
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(50),
        color = p.chip,
        border = BorderStroke(1.dp, p.border)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (dotColor != null) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(dotColor))
                Spacer(Modifier.width(7.dp))
            }
            if (icon != null) {
                Icon(icon, null, Modifier.size(16.dp), tint = p.accent)
                Spacer(Modifier.width(6.dp))
            }
            Text(text, color = p.text, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
internal fun LzWelcome(p: LzPalette, isAr: Boolean) {
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        LzLogo(logoSize = 168.dp)
        Spacer(Modifier.height(18.dp))
        Text(
            if (isAr) "مرحباً بك في Lazaynova 👋" else "Welcome to Lazaynova 👋",
            color = p.text, fontSize = 22.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(8.dp))
        Text(
            if (isAr) "أنا مساعدك الذكي، جاهز لمساعدتك في أي شيء تخيّله أو تحتاجه."
            else "I'm your AI assistant, ready to help with anything you imagine or need.",
            color = p.textDim, fontSize = 15.sp, lineHeight = 22.sp, textAlign = TextAlign.Center
        )
    }
}

@Composable
internal fun LzMessageBubble(
    p: LzPalette,
    isAr: Boolean,
    message: ChatMessageItem,
    onCopy: (String) -> Unit,
    onShare: (String) -> Unit
) {
    val isUser = message.role == "user"
    val userSide: Arrangement.Horizontal = if (isAr) Arrangement.Start else Arrangement.End
    val botSide: Arrangement.Horizontal = if (isAr) Arrangement.End else Arrangement.Start
    val bubbleColor = when {
        message.isError -> p.danger.copy(alpha = 0.12f)
        isUser -> p.accent
        else -> p.surface
    }
    val textColor = when {
        message.isError -> p.danger
        isUser -> Color.White
        else -> p.text
    }
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = if (isUser) userSide else botSide) {
        Column(
            modifier = Modifier
                .widthIn(max = 330.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(bubbleColor)
                .then(if (isUser) Modifier else Modifier.border(1.dp, p.border, RoundedCornerShape(18.dp)))
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            Text(
                text = message.content,
                style = TextStyle(
                    color = textColor,
                    fontSize = 15.sp,
                    lineHeight = 23.sp,
                    textDirection = TextDirection.Content
                )
            )
            if (!isUser && !message.isError) {
                val meta = listOfNotNull(
                    message.engineName,
                    message.latencyMs?.let { "$it ms" }
                ).joinToString(" • ")
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(meta, color = p.textDim, fontSize = 11.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    IconButton(onClick = { onCopy(message.content) }, modifier = Modifier.size(34.dp)) {
                        Icon(Icons.Default.ContentCopy, contentDescription = null, tint = p.textDim, modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = { onShare(message.content) }, modifier = Modifier.size(34.dp)) {
                        Icon(Icons.Default.Share, contentDescription = null, tint = p.textDim, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
    }
}

@Composable
internal fun LzTyping(p: LzPalette, isAr: Boolean) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(18.dp))
            .background(p.surface)
            .border(1.dp, p.border, RoundedCornerShape(18.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        CircularProgressIndicator(Modifier.size(16.dp), color = p.accent, strokeWidth = 2.dp)
        Spacer(Modifier.width(10.dp))
        Text(if (isAr) "يفكّر…" else "Thinking…", color = p.textDim, fontSize = 14.sp)
    }
}

@Composable
internal fun LzInputBar(
    p: LzPalette,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    isSending: Boolean,
    canSend: Boolean,
    onSend: () -> Unit,
    onPlus: () -> Unit,
    onMic: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(32.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(p.surface, shape)
            .border(1.5.dp, Brush.linearGradient(listOf(p.accent, p.accent2, p.accent)), shape)
            .padding(6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(CircleShape)
                .border(1.dp, p.border, CircleShape)
                .clickable(onClick = onPlus),
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Default.Add, contentDescription = null, tint = p.accent)
        }
        Spacer(Modifier.width(8.dp))
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.weight(1f),
            textStyle = TextStyle(color = p.text, fontSize = 16.sp, textDirection = TextDirection.Content),
            cursorBrush = SolidColor(p.accent),
            minLines = 1,
            maxLines = 5,
            decorationBox = { inner ->
                Box(modifier = Modifier.padding(vertical = 10.dp), contentAlignment = Alignment.CenterStart) {
                    if (value.isEmpty()) {
                        Text(placeholder, color = p.textDim, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    inner()
                }
            }
        )
        IconButton(onClick = onMic) {
            Icon(Icons.Default.Mic, contentDescription = null, tint = p.accent)
        }
        val sendBrush: Brush = if (canSend) Brush.linearGradient(listOf(p.accent, p.accent2)) else SolidColor(p.border)
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .background(sendBrush)
                .clickable(enabled = canSend, onClick = onSend),
            contentAlignment = Alignment.Center
        ) {
            if (isSending) {
                CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
            } else {
                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = null, tint = Color.White)
            }
        }
    }
}

@Composable
internal fun LzSearchField(p: LzPalette, value: String, onValueChange: (String) -> Unit, placeholder: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(p.chip)
            .border(1.dp, p.border, RoundedCornerShape(24.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(Icons.Default.Search, contentDescription = null, tint = p.textDim, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(10.dp))
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.weight(1f),
            singleLine = true,
            textStyle = TextStyle(color = p.text, fontSize = 15.sp, textDirection = TextDirection.Content),
            cursorBrush = SolidColor(p.accent),
            decorationBox = { inner ->
                Box(contentAlignment = Alignment.CenterStart) {
                    if (value.isEmpty()) Text(placeholder, color = p.textDim, fontSize = 15.sp)
                    inner()
                }
            }
        )
    }
}

@Composable
internal fun LzAvatar(p: LzPalette, email: String?, avatarSize: androidx.compose.ui.unit.Dp) {
    val initial = email?.trim()?.firstOrNull()?.uppercaseChar()?.toString() ?: "L"
    Box(
        modifier = Modifier
            .size(avatarSize)
            .clip(CircleShape)
            .background(Brush.linearGradient(listOf(p.accent, p.accent2))),
        contentAlignment = Alignment.Center
    ) {
        Text(initial, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
    }
}

@Composable
internal fun LzSectionLabel(p: LzPalette, label: String) {
    Text(
        text = label,
        color = p.textDim,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(start = 6.dp, top = 16.dp, bottom = 4.dp)
    )
}

@Composable
internal fun LzDrawerItem(
    p: LzPalette,
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    selected: Boolean = false,
    soon: Boolean = false,
    trailing: String? = null
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (selected) p.chip else Color.Transparent)
            .alpha(if (soon) 0.55f else 1f)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = if (selected) p.accent else p.textDim, modifier = Modifier.size(22.dp))
        Spacer(Modifier.width(12.dp))
        Text(
            label,
            color = p.text,
            fontSize = 15.sp,
            modifier = Modifier.weight(1f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        if (trailing != null) {
            Text(trailing, color = p.textDim, fontSize = 11.sp)
        }
    }
}

@Composable
internal fun LzDrawerContent(
    p: LzPalette,
    isAr: Boolean,
    state: MainChatUiState,
    email: String?,
    search: String,
    onSearch: (String) -> Unit,
    dark: Boolean,
    onToggleTheme: () -> Unit,
    onNewChat: () -> Unit,
    onSelectConversation: (String) -> Unit,
    onSelectEngine: (LazaynovaEngine) -> Unit,
    onToggleLanguage: () -> Unit,
    onSoon: () -> Unit,
    onLogout: () -> Unit
) {
    fun tr(ar: String, en: String): String = if (isAr) ar else en
    val filtered = state.conversations.filter {
        search.isBlank() || it.title.contains(search, ignoreCase = true)
    }
    val engines = LazaynovaEngine.values().toList()
    val soonRows = listOf(
        Pair(Icons.Default.Description, tr("المكتبة", "Library")),
        Pair(Icons.Default.Image, tr("الوسائط", "Media")),
        Pair(Icons.Default.Notifications, tr("الجدولة والتذكيرات", "Schedule & reminders")),
        Pair(Icons.Default.SmartToy, tr("الوكلاء الأذكياء", "Smart agents"))
    )
    val soonLabel = tr("قريباً", "Soon")

    Column(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    LzLogo(logoSize = 42.dp)
                    Spacer(Modifier.width(10.dp))
                    Text("Lazaynova", color = p.text, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.height(14.dp))
                LzSearchField(p, search, onSearch, tr("بحث في المحادثات", "Search chats"))
                Spacer(Modifier.height(10.dp))
            }
            item {
                LzDrawerItem(p, Icons.Default.Add, tr("دردشة جديدة", "New chat"), onNewChat, selected = true)
            }
            item { LzSectionLabel(p, tr("المحادثات", "Chats")) }
            if (filtered.isEmpty()) {
                item {
                    Text(
                        tr("لا توجد محادثات بعد.", "No chats yet."),
                        color = p.textDim, fontSize = 13.sp,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }
            itemsIndexed(filtered) { _, c ->
                LzDrawerItem(
                    p, Icons.Default.ChatBubbleOutline,
                    c.title.ifBlank { "…" },
                    onClick = { onSelectConversation(c.id) },
                    selected = c.id == state.activeConversationId
                )
            }
            item { LzSectionLabel(p, tr("المحركات", "Engines")) }
            itemsIndexed(engines) { _, e ->
                LzDrawerItem(
                    p,
                    when (e) {
                        LazaynovaEngine.CHAT -> Icons.Default.ChatBubbleOutline
                        LazaynovaEngine.RESEARCH -> Icons.Default.Search
                        LazaynovaEngine.CODING -> Icons.Default.Code
                        LazaynovaEngine.DOCUMENTS -> Icons.Default.Description
                    },
                    if (isAr) e.arLabel else e.enLabel,
                    onClick = { onSelectEngine(e) },
                    selected = state.selectedTool == e
                )
            }
            item { LzSectionLabel(p, tr("الإعدادات", "Settings")) }
            item {
                LzDrawerItem(
                    p, Icons.Default.Language,
                    tr("اللغة: العربية", "Language: English"),
                    onToggleLanguage,
                    trailing = tr("تبديل", "Switch")
                )
            }
            item {
                LzDrawerItem(
                    p,
                    if (dark) Icons.Default.DarkMode else Icons.Default.LightMode,
                    if (dark) tr("المظهر: داكن", "Theme: dark") else tr("المظهر: فاتح", "Theme: light"),
                    onToggleTheme,
                    trailing = tr("تبديل", "Switch")
                )
            }
            item { LzSectionLabel(p, tr("ميزات قيد البناء", "In development")) }
            itemsIndexed(soonRows) { _, row ->
                LzDrawerItem(p, row.first, row.second, onSoon, soon = true, trailing = soonLabel)
            }
        }
        HorizontalDivider(color = p.border)
        Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            LzAvatar(p, email, 40.dp)
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(email ?: "—", color = p.text, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("v${BuildConfig.VERSION_NAME}", color = p.textDim, fontSize = 11.sp)
            }
            IconButton(onClick = onLogout) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = p.danger)
            }
        }
    }
}

private enum class LzTileKind { ENGINE, TEMPLATE, SOON }

private data class LzTileDef(
    val kind: LzTileKind,
    val ar: String,
    val en: String,
    val icon: ImageVector,
    val engine: LazaynovaEngine? = null,
    val templateAr: String = "",
    val templateEn: String = ""
)

@Composable
private fun LzQuick(
    p: LzPalette,
    label: String,
    icon: ImageVector,
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(p.chip)
            .border(1.dp, p.border, RoundedCornerShape(16.dp))
            .alpha(if (enabled) 1f else 0.5f)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = p.accent, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(8.dp))
        Text(label, color = p.text, fontSize = 13.sp)
    }
}

@Composable
private fun LzTile(
    p: LzPalette,
    label: String,
    icon: ImageVector,
    selected: Boolean,
    soon: Boolean,
    soonLabel: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .background(if (selected) p.chip else p.bg)
            .border(1.dp, if (selected) p.accent else p.border, RoundedCornerShape(18.dp))
            .alpha(if (soon) 0.5f else 1f)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(icon, contentDescription = null, tint = p.accent, modifier = Modifier.size(28.dp))
        Spacer(Modifier.height(8.dp))
        Text(label, color = p.text, fontSize = 12.sp, textAlign = TextAlign.Center, maxLines = 2, minLines = 2)
        if (soon) {
            Text(soonLabel, color = p.textDim, fontSize = 10.sp)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun LzToolsSheet(
    p: LzPalette,
    isAr: Boolean,
    selected: LazaynovaEngine,
    onDismiss: () -> Unit,
    onPickFile: () -> Unit,
    onEngine: (LazaynovaEngine) -> Unit,
    onTemplate: (String) -> Unit,
    onSoon: () -> Unit
) {
    fun tr(ar: String, en: String): String = if (isAr) ar else en
    val tiles = listOf(
        LzTileDef(LzTileKind.ENGINE, "محادثة", "Chat", Icons.Default.ChatBubbleOutline, LazaynovaEngine.CHAT),
        LzTileDef(LzTileKind.ENGINE, "بحث معمّق", "Deep research", Icons.Default.Search, LazaynovaEngine.RESEARCH),
        LzTileDef(LzTileKind.ENGINE, "البرمجة", "Coding", Icons.Default.Code, LazaynovaEngine.CODING),
        LzTileDef(LzTileKind.ENGINE, "المستندات", "Documents", Icons.Default.Description, LazaynovaEngine.DOCUMENTS),
        LzTileDef(LzTileKind.TEMPLATE, "ترجمة", "Translate", Icons.Default.Translate, null, "ترجم إلى الإنجليزية:\n", "Translate to Arabic:\n"),
        LzTileDef(LzTileKind.TEMPLATE, "تلخيص", "Summarize", Icons.Default.Edit, null, "لخّص النص التالي:\n", "Summarize the following text:\n"),
        LzTileDef(LzTileKind.SOON, "إنشاء صور", "Create images", Icons.Default.Image),
        LzTileDef(LzTileKind.SOON, "فيديو", "Video", Icons.Default.Videocam),
        LzTileDef(LzTileKind.SOON, "توليد الموسيقى", "Music", Icons.Default.MusicNote),
        LzTileDef(LzTileKind.SOON, "مكالمة ذكية", "Smart call", Icons.Default.Phone),
        LzTileDef(LzTileKind.SOON, "الوكلاء الأذكياء", "Smart agents", Icons.Default.SmartToy),
        LzTileDef(LzTileKind.SOON, "التذكيرات", "Reminders", Icons.Default.Notifications)
    )
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = p.surface,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    tr("لوحة المهام والأدوات", "Tasks & tools"),
                    color = p.text, fontSize = 17.sp, fontWeight = FontWeight.Bold,
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = null, tint = p.textDim)
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                LzQuick(p, tr("ملفات", "Files"), Icons.Default.AttachFile, true, onPickFile, Modifier.weight(1f))
                LzQuick(p, tr("كاميرا", "Camera"), Icons.Default.CameraAlt, false, onSoon, Modifier.weight(1f))
                LzQuick(p, tr("صورة", "Image"), Icons.Default.Image, false, onSoon, Modifier.weight(1f))
            }
            Spacer(Modifier.height(14.dp))
            tiles.chunked(3).forEach { rowTiles ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    rowTiles.forEach { t ->
                        LzTile(
                            p = p,
                            label = tr(t.ar, t.en),
                            icon = t.icon,
                            selected = t.kind == LzTileKind.ENGINE && t.engine == selected,
                            soon = t.kind == LzTileKind.SOON,
                            soonLabel = tr("قريباً", "Soon"),
                            onClick = {
                                when (t.kind) {
                                    LzTileKind.ENGINE -> t.engine?.let { onEngine(it) }
                                    LzTileKind.TEMPLATE -> onTemplate(tr(t.templateAr, t.templateEn))
                                    LzTileKind.SOON -> onSoon()
                                }
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    repeat(3 - rowTiles.size) { Spacer(Modifier.weight(1f)) }
                }
                Spacer(Modifier.height(10.dp))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun LzAccountSheet(
    p: LzPalette,
    isAr: Boolean,
    state: MainChatUiState,
    email: String?,
    dark: Boolean,
    onDismiss: () -> Unit,
    onRetry: () -> Unit,
    onToggleLanguage: () -> Unit,
    onToggleTheme: () -> Unit,
    onLogout: () -> Unit
) {
    fun tr(ar: String, en: String): String = if (isAr) ar else en
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = p.surface,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                LzAvatar(p, email, 48.dp)
                Spacer(Modifier.width(12.dp))
                Column {
                    Text(email ?: "—", color = p.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    Text(tr("تم تسجيل الدخول", "Signed in"), color = p.textDim, fontSize = 12.sp)
                }
            }
            HorizontalDivider(color = p.border)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(10.dp).clip(CircleShape)
                        .background(if (state.backendReachable) p.success else p.danger)
                )
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        if (state.backendReachable) tr("الخادم متصل", "Server connected")
                        else tr("الخادم غير متصل", "Server offline"),
                        color = p.text, fontSize = 14.sp
                    )
                    Text(state.baseUrl, color = p.textDim, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Button(
                    onClick = onRetry,
                    colors = ButtonDefaults.buttonColors(containerColor = p.accent)
                ) { Text(tr("إعادة الاتصال", "Reconnect"), color = Color.White, fontSize = 12.sp) }
            }
            LzDrawerItem(p, Icons.Default.Language, tr("تبديل اللغة (عربي / English)", "Switch language (عربي / English)"), onToggleLanguage)
            LzDrawerItem(
                p,
                if (dark) Icons.Default.LightMode else Icons.Default.DarkMode,
                if (dark) tr("التحويل إلى المظهر الفاتح", "Switch to light theme") else tr("التحويل إلى المظهر الداكن", "Switch to dark theme"),
                onToggleTheme
            )
            Button(
                onClick = onLogout,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = p.danger)
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = Color.White)
                Spacer(Modifier.width(8.dp))
                Text(tr("تسجيل الخروج", "Sign out"), color = Color.White)
            }
        }
    }
}
