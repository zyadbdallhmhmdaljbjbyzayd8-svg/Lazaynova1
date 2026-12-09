package com.lazaynova.app

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp

data class LzPalette(
    val isDark: Boolean,
    val bg: Color,
    val surface: Color,
    val chip: Color,
    val border: Color,
    val text: Color,
    val textDim: Color,
    val accent: Color,
    val accent2: Color,
    val danger: Color,
    val success: Color
)

val LzLightPalette = LzPalette(
    isDark = false,
    bg = Color(0xFFF4F5FF),
    surface = Color(0xFFFFFFFF),
    chip = Color(0xFFECEEFF),
    border = Color(0xFFDDE1F7),
    text = Color(0xFF15183F),
    textDim = Color(0xFF5E6384),
    accent = Color(0xFF4F46E5),
    accent2 = Color(0xFF8B5CF6),
    danger = Color(0xFFDC2626),
    success = Color(0xFF16A34A)
)

val LzDarkPalette = LzPalette(
    isDark = true,
    bg = Color(0xFF0A0E1F),
    surface = Color(0xFF121733),
    chip = Color(0xFF1B2147),
    border = Color(0xFF2A3263),
    text = Color(0xFFEAEBFF),
    textDim = Color(0xFF9AA0C8),
    accent = Color(0xFF818CF8),
    accent2 = Color(0xFFA78BFA),
    danger = Color(0xFFF87171),
    success = Color(0xFF4ADE80)
)

val LocalLzPalette = staticCompositionLocalOf { LzLightPalette }

@Composable
fun LazaynovaTheme(dark: Boolean, content: @Composable () -> Unit) {
    val p = if (dark) LzDarkPalette else LzLightPalette
    val scheme = if (dark) {
        darkColorScheme(
            primary = p.accent,
            secondary = p.accent2,
            background = p.bg,
            surface = p.surface,
            onSurface = p.text,
            onBackground = p.text
        )
    } else {
        lightColorScheme(
            primary = p.accent,
            secondary = p.accent2,
            background = p.bg,
            surface = p.surface,
            onSurface = p.text,
            onBackground = p.text
        )
    }
    CompositionLocalProvider(LocalLzPalette provides p) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}

@Composable
fun LzLogo(logoSize: Dp, modifier: Modifier = Modifier) {
    val c1 = Color(0xFF3B82F6)
    val c2 = Color(0xFF8B5CF6)
    Canvas(modifier = modifier.size(logoSize)) {
        val w = size.width
        val h = size.height
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(c2.copy(alpha = 0.30f), Color.Transparent),
                radius = w * 0.5f
            ),
            radius = w * 0.5f
        )
        drawOval(
            color = c2.copy(alpha = 0.55f),
            topLeft = Offset(w * 0.04f, h * 0.42f),
            size = Size(w * 0.92f, h * 0.30f),
            style = Stroke(width = w * 0.012f)
        )
        val body = Path().apply {
            moveTo(w * 0.30f, h * 0.12f)
            lineTo(w * 0.50f, h * 0.12f)
            lineTo(w * 0.50f, h * 0.62f)
            lineTo(w * 0.82f, h * 0.62f)
            lineTo(w * 0.82f, h * 0.84f)
            lineTo(w * 0.30f, h * 0.84f)
            close()
        }
        drawPath(
            path = body,
            brush = Brush.linearGradient(
                colors = listOf(c1, c2),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            )
        )
        val shine = Path().apply {
            moveTo(w * 0.30f, h * 0.12f)
            lineTo(w * 0.36f, h * 0.12f)
            lineTo(w * 0.36f, h * 0.78f)
            lineTo(w * 0.30f, h * 0.84f)
            close()
        }
        drawPath(path = shine, color = Color.White.copy(alpha = 0.28f))
    }
}
