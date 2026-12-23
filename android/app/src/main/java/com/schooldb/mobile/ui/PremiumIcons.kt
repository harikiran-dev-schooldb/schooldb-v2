package com.schooldb.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Opaque soft-tinted squircle icon container.
 * Uses color lerp against surface instead of alpha translucency so drop shadows
 * or background gradients can never bleed through and muddy the icon fill.
 */
@Composable
internal fun PremiumIconBadge(
    icon: ImageVector,
    modifier: Modifier = Modifier,
    accent: Color = MaterialTheme.colorScheme.primary,
    size: Dp = 38.dp,
    iconSize: Dp = size * 0.50f,
    cornerRadius: Dp = (size.value * 0.29f).dp,
    filled: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val effectiveAccent = if (!isLight && !filled && accent.luminance() < 0.32f) {
        lerp(accent, Color.White, 0.38f)
    } else {
        accent
    }
    val containerColor = if (filled) {
        accent
    } else {
        lerp(colors.surface, effectiveAccent, if (isLight) 0.11f else 0.18f)
    }
    val borderColor = if (filled) {
        Color.Transparent
    } else {
        lerp(colors.surface, effectiveAccent, if (isLight) 0.22f else 0.34f)
    }
    val tintColor = if (filled) {
        if (accent.luminance() > 0.5f) Color(0xFF0B1220) else Color.White
    } else {
        effectiveAccent
    }

    Surface(
        modifier = modifier.size(size),
        shape = RoundedCornerShape(cornerRadius),
        color = containerColor,
        contentColor = tintColor,
        border = if (filled) null else BorderStroke(1.dp, borderColor),
        shadowElevation = 0.dp,
        tonalElevation = 0.dp,
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(iconSize),
                tint = tintColor,
            )
        }
    }
}

/**
 * Bespoke rounded SF-Symbols-inspired vector glyphs for active navigation states
 * and primary chrome so selected tabs feel crisp, solid, and intentional.
 */
object SchoolDbNavIcons {

    fun filledFor(label: String, fallback: ImageVector): ImageVector {
        val key = label.trim().lowercase()
        return when {
            key == "home" || key == "today" || key == "overview" -> HomeFilled
            key.contains("attend") -> CalendarCheckFilled
            key.contains("fee") || key.contains("pay") -> WalletFilled
            key.contains("report") || key.contains("analytic") -> ChartBarFilled
            key == "more" || key == "tools" || key == "menu" -> GridFilled
            key.contains("notice") || key.contains("announce") || key.contains("alert") -> BellFilled
            key.contains("class") || key.contains("homework") || key.contains("subject") -> BookFilled
            key.contains("time") || key.contains("schedule") -> ClockFilled
            key.contains("profile") || key.contains("account") || key.contains("child") -> PersonFilled
            key.contains("query") || key.contains("querie") || key.contains("message") || key.contains("support") -> MessageFilled
            else -> fallback
        }
    }

    val HomeFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbHomeFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                moveTo(10.8f, 2.9f)
                curveTo(11.5f, 2.3f, 12.5f, 2.3f, 13.2f, 2.9f)
                lineTo(20.6f, 9.2f)
                curveTo(21.2f, 9.7f, 21.5f, 10.4f, 21.5f, 11.2f)
                lineTo(21.5f, 19.0f)
                curveTo(21.5f, 20.4f, 20.4f, 21.5f, 19.0f, 21.5f)
                lineTo(5.0f, 21.5f)
                curveTo(3.6f, 21.5f, 2.5f, 20.4f, 2.5f, 19.0f)
                lineTo(2.5f, 11.2f)
                curveTo(2.5f, 10.4f, 2.8f, 9.7f, 3.4f, 9.2f)
                close()
                // Rounded door cutout
                moveTo(9.8f, 19.6f)
                lineTo(9.8f, 15.0f)
                curveTo(9.8f, 13.8f, 10.8f, 12.8f, 12.0f, 12.8f)
                curveTo(13.2f, 12.8f, 14.2f, 13.8f, 14.2f, 15.0f)
                lineTo(14.2f, 19.6f)
                close()
            }
        }.build()
    }

    val CalendarCheckFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbCalendarCheckFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                // Calendar body
                moveTo(6.0f, 5.2f)
                lineTo(7.2f, 5.2f)
                lineTo(7.2f, 3.4f)
                curveTo(7.2f, 2.8f, 7.7f, 2.3f, 8.3f, 2.3f)
                curveTo(8.9f, 2.3f, 9.4f, 2.8f, 9.4f, 3.4f)
                lineTo(9.4f, 5.2f)
                lineTo(14.6f, 5.2f)
                lineTo(14.6f, 3.4f)
                curveTo(14.6f, 2.8f, 15.1f, 2.3f, 15.7f, 2.3f)
                curveTo(16.3f, 2.3f, 16.8f, 2.8f, 16.8f, 3.4f)
                lineTo(16.8f, 5.2f)
                lineTo(18.0f, 5.2f)
                curveTo(19.9f, 5.2f, 21.3f, 6.6f, 21.3f, 8.5f)
                lineTo(21.3f, 18.2f)
                curveTo(21.3f, 20.1f, 19.9f, 21.5f, 18.0f, 21.5f)
                lineTo(6.0f, 21.5f)
                curveTo(4.1f, 21.5f, 2.7f, 20.1f, 2.7f, 18.2f)
                lineTo(2.7f, 8.5f)
                curveTo(2.7f, 6.6f, 4.1f, 5.2f, 6.0f, 5.2f)
                close()
                // Header divider cutout
                moveTo(5.0f, 9.4f)
                lineTo(19.0f, 9.4f)
                lineTo(19.0f, 10.6f)
                lineTo(5.0f, 10.6f)
                close()
                // Bold checkmark cutout
                moveTo(15.6f, 13.0f)
                curveTo(16.0f, 12.6f, 16.6f, 12.6f, 17.0f, 13.0f)
                curveTo(17.4f, 13.4f, 17.4f, 14.0f, 17.0f, 14.4f)
                lineTo(12.0f, 19.0f)
                curveTo(11.6f, 19.4f, 11.0f, 19.4f, 10.6f, 19.0f)
                lineTo(7.8f, 16.4f)
                curveTo(7.4f, 16.0f, 7.4f, 15.4f, 7.8f, 15.0f)
                curveTo(8.2f, 14.6f, 8.8f, 14.6f, 9.2f, 15.0f)
                lineTo(11.3f, 17.0f)
                close()
            }
        }.build()
    }

    val WalletFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbWalletFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                moveTo(5.4f, 4.5f)
                lineTo(18.6f, 4.5f)
                curveTo(20.3f, 4.5f, 21.6f, 5.8f, 21.6f, 7.5f)
                lineTo(21.6f, 17.5f)
                curveTo(21.6f, 19.2f, 20.3f, 20.5f, 18.6f, 20.5f)
                lineTo(5.4f, 20.5f)
                curveTo(3.7f, 20.5f, 2.4f, 19.2f, 2.4f, 17.5f)
                lineTo(2.4f, 7.5f)
                curveTo(2.4f, 5.8f, 3.7f, 4.5f, 5.4f, 4.5f)
                close()
                // Crisp horizontal stripe cutout
                moveTo(4.2f, 8.2f)
                lineTo(19.8f, 8.2f)
                lineTo(19.8f, 10.6f)
                lineTo(4.2f, 10.6f)
                close()
                // Card chip cutout
                moveTo(14.8f, 13.8f)
                lineTo(18.6f, 13.8f)
                curveTo(19.2f, 13.8f, 19.6f, 14.2f, 19.6f, 14.8f)
                curveTo(19.6f, 15.4f, 19.2f, 15.8f, 18.6f, 15.8f)
                lineTo(14.8f, 15.8f)
                curveTo(14.2f, 15.8f, 13.8f, 15.4f, 13.8f, 14.8f)
                curveTo(13.8f, 14.2f, 14.2f, 13.8f, 14.8f, 13.8f)
                close()
            }
        }.build()
    }

    val ChartBarFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbChartBarFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                // Bar 1 (short)
                moveTo(4.5f, 12.2f)
                curveTo(4.5f, 11.4f, 5.2f, 10.7f, 6.0f, 10.7f)
                curveTo(6.8f, 10.7f, 7.5f, 11.4f, 7.5f, 12.2f)
                lineTo(7.5f, 19.5f)
                curveTo(7.5f, 20.3f, 6.8f, 21.0f, 6.0f, 21.0f)
                curveTo(5.2f, 21.0f, 4.5f, 20.3f, 4.5f, 19.5f)
                close()
                // Bar 2 (tallest)
                moveTo(10.5f, 4.5f)
                curveTo(10.5f, 3.7f, 11.2f, 3.0f, 12.0f, 3.0f)
                curveTo(12.8f, 3.0f, 13.5f, 3.7f, 13.5f, 4.5f)
                lineTo(13.5f, 19.5f)
                curveTo(13.5f, 20.3f, 12.8f, 21.0f, 12.0f, 21.0f)
                curveTo(11.2f, 21.0f, 10.5f, 20.3f, 10.5f, 19.5f)
                close()
                // Bar 3 (medium)
                moveTo(16.5f, 8.6f)
                curveTo(16.5f, 7.8f, 17.2f, 7.1f, 18.0f, 7.1f)
                curveTo(18.8f, 7.1f, 19.5f, 7.8f, 19.5f, 8.6f)
                lineTo(19.5f, 19.5f)
                curveTo(19.5f, 20.3f, 18.8f, 21.0f, 18.0f, 21.0f)
                curveTo(17.2f, 21.0f, 16.5f, 20.3f, 16.5f, 19.5f)
                close()
            }
        }.build()
    }

    val GridFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbGridFilled", 24.dp, 24.dp, 24f, 24f).apply {
            fun squircle(x: Float, y: Float, s: Float = 7.4f, r: Float = 2.2f) {
                path(fill = SolidColor(Color.Black)) {
                    moveTo(x + r, y)
                    lineTo(x + s - r, y)
                    curveTo(x + s, y, x + s, y, x + s, y + r)
                    lineTo(x + s, y + s - r)
                    curveTo(x + s, y + s, x + s, y + s, x + s - r, y + s)
                    lineTo(x + r, y + s)
                    curveTo(x, y + s, x, y + s, x, y + s - r)
                    lineTo(x, y + r)
                    curveTo(x, y, x, y, x + r, y)
                    close()
                }
            }
            squircle(3.3f, 3.3f)
            squircle(13.3f, 3.3f)
            squircle(3.3f, 13.3f)
            squircle(13.3f, 13.3f)
        }.build()
    }

    val BellFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbBellFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12.0f, 2.5f)
                curveTo(8.1f, 2.5f, 5.2f, 5.5f, 5.2f, 9.4f)
                lineTo(5.2f, 13.7f)
                curveTo(5.2f, 14.3f, 4.9f, 15.0f, 4.4f, 15.5f)
                lineTo(3.4f, 16.6f)
                curveTo(2.9f, 17.1f, 3.3f, 18.0f, 4.0f, 18.0f)
                lineTo(20.0f, 18.0f)
                curveTo(20.7f, 18.0f, 21.1f, 17.1f, 20.6f, 16.6f)
                lineTo(19.6f, 15.5f)
                curveTo(19.1f, 15.0f, 18.8f, 14.3f, 18.8f, 13.7f)
                lineTo(18.8f, 9.4f)
                curveTo(18.8f, 5.5f, 15.9f, 2.5f, 12.0f, 2.5f)
                close()
                moveTo(9.8f, 19.3f)
                curveTo(10.1f, 20.7f, 11.0f, 21.5f, 12.0f, 21.5f)
                curveTo(13.0f, 21.5f, 13.9f, 20.7f, 14.2f, 19.3f)
                close()
            }
        }.build()
    }

    val BookFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbBookFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                moveTo(6.2f, 3.0f)
                lineTo(18.2f, 3.0f)
                curveTo(19.5f, 3.0f, 20.5f, 4.0f, 20.5f, 5.3f)
                lineTo(20.5f, 18.7f)
                curveTo(20.5f, 20.0f, 19.5f, 21.0f, 18.2f, 21.0f)
                lineTo(6.2f, 21.0f)
                curveTo(4.7f, 21.0f, 3.5f, 19.8f, 3.5f, 18.3f)
                lineTo(3.5f, 5.7f)
                curveTo(3.5f, 4.2f, 4.7f, 3.0f, 6.2f, 3.0f)
                close()
                moveTo(7.4f, 7.6f)
                lineTo(16.6f, 7.6f)
                lineTo(16.6f, 9.2f)
                lineTo(7.4f, 9.2f)
                close()
                moveTo(7.4f, 11.6f)
                lineTo(13.6f, 11.6f)
                lineTo(13.6f, 13.2f)
                lineTo(7.4f, 13.2f)
                close()
            }
        }.build()
    }

    val ClockFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbClockFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                moveTo(12.0f, 2.5f)
                curveTo(17.2f, 2.5f, 21.5f, 6.8f, 21.5f, 12.0f)
                curveTo(21.5f, 17.2f, 17.2f, 21.5f, 12.0f, 21.5f)
                curveTo(6.8f, 21.5f, 2.5f, 17.2f, 2.5f, 12.0f)
                curveTo(2.5f, 6.8f, 6.8f, 2.5f, 12.0f, 2.5f)
                close()
                moveTo(11.1f, 7.2f)
                lineTo(12.9f, 7.2f)
                lineTo(12.9f, 11.4f)
                lineTo(16.2f, 13.4f)
                lineTo(15.2f, 14.9f)
                lineTo(11.1f, 12.4f)
                close()
            }
        }.build()
    }

    val PersonFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbPersonFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12.0f, 3.2f)
                curveTo(14.3f, 3.2f, 16.2f, 5.1f, 16.2f, 7.4f)
                curveTo(16.2f, 9.7f, 14.3f, 11.6f, 12.0f, 11.6f)
                curveTo(9.7f, 11.6f, 7.8f, 9.7f, 7.8f, 7.4f)
                curveTo(7.8f, 5.1f, 9.7f, 3.2f, 12.0f, 3.2f)
                close()
                moveTo(5.0f, 19.2f)
                curveTo(5.0f, 15.8f, 8.1f, 13.4f, 12.0f, 13.4f)
                curveTo(15.9f, 13.4f, 19.0f, 15.8f, 19.0f, 19.2f)
                curveTo(19.0f, 20.4f, 18.0f, 21.3f, 16.8f, 21.3f)
                lineTo(7.2f, 21.3f)
                curveTo(6.0f, 21.3f, 5.0f, 20.4f, 5.0f, 19.2f)
                close()
            }
        }.build()
    }

    val MessageFilled: ImageVector by lazy {
        ImageVector.Builder("SchoolDbMessageFilled", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd) {
                moveTo(5.5f, 4.0f)
                lineTo(18.5f, 4.0f)
                curveTo(20.2f, 4.0f, 21.5f, 5.3f, 21.5f, 7.0f)
                lineTo(21.5f, 14.5f)
                curveTo(21.5f, 16.2f, 20.2f, 17.5f, 18.5f, 17.5f)
                lineTo(9.8f, 17.5f)
                lineTo(5.3f, 20.8f)
                curveTo(4.7f, 21.2f, 3.8f, 20.8f, 3.8f, 20.0f)
                lineTo(3.8f, 17.3f)
                curveTo(3.0f, 16.7f, 2.5f, 15.7f, 2.5f, 14.5f)
                lineTo(2.5f, 7.0f)
                curveTo(2.5f, 5.3f, 3.8f, 4.0f, 5.5f, 4.0f)
                close()
                moveTo(7.2f, 8.8f)
                lineTo(16.8f, 8.8f)
                lineTo(16.8f, 10.4f)
                lineTo(7.2f, 10.4f)
                close()
                moveTo(7.2f, 12.2f)
                lineTo(13.6f, 12.2f)
                lineTo(13.6f, 13.8f)
                lineTo(7.2f, 13.8f)
                close()
            }
        }.build()
    }

    /** Crisp 2.1px-stroke rounded chevron matching SF Symbols disclosure indicator. */
    val ChevronRight: ImageVector by lazy {
        ImageVector.Builder("SchoolDbChevronRight", 24.dp, 24.dp, 24f, 24f).apply {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 2.1f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            ) {
                moveTo(9.5f, 6.2f)
                lineTo(15.2f, 12.0f)
                lineTo(9.5f, 17.8f)
            }
        }.build()
    }
}
