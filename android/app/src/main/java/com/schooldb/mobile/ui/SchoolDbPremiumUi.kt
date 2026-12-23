package com.schooldb.mobile.ui

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.Moon
import com.composables.icons.lucide.Smartphone
import com.composables.icons.lucide.Sun
import com.schooldb.mobile.preferences.ThemeModePreference

enum class SchoolDbDialogTone {
    PRIMARY,
    DESTRUCTIVE,
    WARNING,
    SUCCESS,
}

@Composable
private fun dialogToneAccent(tone: SchoolDbDialogTone): Color {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    return when (tone) {
        SchoolDbDialogTone.PRIMARY -> colors.primary
        SchoolDbDialogTone.DESTRUCTIVE -> if (isLight) Color(0xFFDC2626) else Color(0xFFF87171)
        SchoolDbDialogTone.WARNING -> if (isLight) Color(0xFFD97706) else Color(0xFFFBBF24)
        SchoolDbDialogTone.SUCCESS -> if (isLight) Color(0xFF059669) else Color(0xFF34D399)
    }
}

/**
 * Premium drop-in replacement for stock Material3 AlertDialog across SchoolDB.
 * Pure crisp surface (no tonalElevation gray cast), top accent bar, opaque tinted
 * header band, opaque squircle icon badge, anchored footer tray, and silky entrance animation.
 */
@Composable
fun SchoolDbPremiumDialog(
    onDismissRequest: () -> Unit,
    confirmButton: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    dismissButton: (@Composable () -> Unit)? = null,
    icon: (@Composable () -> Unit)? = null,
    title: (@Composable () -> Unit)? = null,
    text: (@Composable () -> Unit)? = null,
    eyebrow: String? = null,
    tone: SchoolDbDialogTone = SchoolDbDialogTone.PRIMARY,
    shape: androidx.compose.ui.graphics.Shape = RoundedCornerShape(24.dp),
    containerColor: Color = MaterialTheme.colorScheme.surface,
    iconTint: Color = dialogToneAccent(tone),
    properties: DialogProperties = DialogProperties(usePlatformDefaultWidth = false),
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val accent = if (tone == SchoolDbDialogTone.PRIMARY) iconTint else dialogToneAccent(tone)

    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { visible = true }
    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(durationMillis = 150),
        label = "dialog-alpha",
    )
    val scale by animateFloatAsState(
        targetValue = if (visible) 1f else 0.94f,
        animationSpec = spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMediumLow),
        label = "dialog-scale",
    )

    val headerFill = lerp(containerColor, accent, if (isLight) 0.045f else 0.10f)
    val footerFill = lerp(containerColor, colors.onSurface, if (isLight) 0.025f else 0.055f)
    val iconBg = lerp(containerColor, accent, if (isLight) 0.12f else 0.24f)
    val iconBorder = lerp(containerColor, accent, if (isLight) 0.24f else 0.38f)

    Dialog(onDismissRequest = onDismissRequest, properties = properties) {
        Surface(
            modifier = modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .widthIn(max = 420.dp)
                .graphicsLayer {
                    this.alpha = alpha
                    scaleX = scale
                    scaleY = scale
                },
            shape = shape,
            color = containerColor,
            tonalElevation = 0.dp,
            shadowElevation = if (isLight) 20.dp else 10.dp,
            border = BorderStroke(1.dp, colors.outlineVariant),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp)
                        .background(Brush.horizontalGradient(listOf(accent.copy(alpha = 0.85f), accent, accent.copy(alpha = 0.85f)))),
                )
                if (icon != null || title != null || !eyebrow.isNullOrBlank()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(headerFill)
                            .padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (icon != null) {
                            Surface(
                                modifier = Modifier.size(44.dp),
                                shape = RoundedCornerShape(13.dp),
                                color = iconBg,
                                contentColor = accent,
                                border = BorderStroke(1.dp, iconBorder),
                                shadowElevation = 0.dp,
                                tonalElevation = 0.dp,
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    CompositionLocalProvider(LocalContentColor provides accent) {
                                        icon()
                                    }
                                }
                            }
                        }
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            if (!eyebrow.isNullOrBlank()) {
                                Text(
                                    text = eyebrow.uppercase(),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 0.9.sp,
                                    color = accent,
                                )
                            }
                            if (title != null) {
                                CompositionLocalProvider(LocalContentColor provides colors.onSurface) {
                                    ProvideTextStyle(
                                        MaterialTheme.typography.titleMedium.copy(
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 18.sp,
                                            lineHeight = 23.sp,
                                        ),
                                        content = title,
                                    )
                                }
                            }
                        }
                    }
                    HorizontalDivider(color = colors.outlineVariant.copy(alpha = 0.65f))
                }

                if (text != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 20.dp, vertical = 18.dp),
                    ) {
                        CompositionLocalProvider(LocalContentColor provides colors.onSurfaceVariant) {
                            ProvideTextStyle(
                                MaterialTheme.typography.bodyMedium.copy(lineHeight = 21.sp),
                                content = text,
                            )
                        }
                    }
                }

                HorizontalDivider(color = colors.outlineVariant.copy(alpha = 0.6f))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(footerFill)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.End),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (dismissButton != null) dismissButton()
                    confirmButton()
                }
            }
        }
    }
}

/**
 * Purpose-built premium confirmation dialog with icon badge, eyebrow label,
 * semantic tone accent, and balanced side-by-side 46.dp action buttons.
 */
@Composable
fun SchoolDbConfirmDialog(
    title: String,
    description: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    dismissLabel: String = "Cancel",
    eyebrow: String? = null,
    icon: ImageVector? = null,
    tone: SchoolDbDialogTone = SchoolDbDialogTone.PRIMARY,
    pending: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    val accent = dialogToneAccent(tone)
    val confirmTextColor = if (accent.luminance() > 0.55f) Color(0xFF0B1220) else Color.White

    SchoolDbPremiumDialog(
        onDismissRequest = { if (!pending) onDismiss() },
        modifier = modifier,
        eyebrow = eyebrow,
        tone = tone,
        icon = icon?.let { vec -> { Icon(vec, contentDescription = null, modifier = Modifier.size(21.dp)) } },
        title = { Text(title) },
        text = { Text(description) },
        confirmButton = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    enabled = !pending,
                    modifier = Modifier.weight(1f).height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, colors.outlineVariant),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = colors.surface,
                        contentColor = colors.onSurface,
                    ),
                ) {
                    Text(dismissLabel, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
                Button(
                    onClick = onConfirm,
                    enabled = !pending,
                    modifier = Modifier.weight(1f).height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = accent,
                        contentColor = confirmTextColor,
                    ),
                    elevation = ButtonDefaults.buttonElevation(defaultElevation = 0.dp, pressedElevation = 0.dp),
                ) {
                    if (pending) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = confirmTextColor,
                        )
                        Spacer(Modifier.width(8.dp))
                    }
                    Text(confirmLabel, fontWeight = FontWeight.Bold, maxLines = 1)
                }
            }
        },
    )
}

/**
 * Shared Appearance selector card (System / Light / Dark) for Admin, Teacher, and Family settings.
 */
@Composable
fun ThemeModeSelectorCard(
    selected: ThemeModePreference,
    onSelect: (ThemeModePreference) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    WorkspacePanel(modifier = modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                PremiumIconBadge(
                    icon = when (selected) {
                        ThemeModePreference.DARK -> Lucide.Moon
                        ThemeModePreference.LIGHT -> Lucide.Sun
                        ThemeModePreference.SYSTEM -> Lucide.Smartphone
                    },
                    accent = colors.primary,
                    size = 38.dp,
                    iconSize = 18.dp,
                    cornerRadius = 11.dp,
                )
                Column(Modifier.weight(1f)) {
                    Text("Appearance", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    Text(
                        "Switch between Light, Dark, or follow your phone theme.",
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ThemeOptionPill(
                    label = "System",
                    icon = Lucide.Smartphone,
                    selected = selected == ThemeModePreference.SYSTEM,
                    onClick = { onSelect(ThemeModePreference.SYSTEM) },
                    modifier = Modifier.weight(1f),
                )
                ThemeOptionPill(
                    label = "Light",
                    icon = Lucide.Sun,
                    selected = selected == ThemeModePreference.LIGHT,
                    onClick = { onSelect(ThemeModePreference.LIGHT) },
                    modifier = Modifier.weight(1f),
                )
                ThemeOptionPill(
                    label = "Dark",
                    icon = Lucide.Moon,
                    selected = selected == ThemeModePreference.DARK,
                    onClick = { onSelect(ThemeModePreference.DARK) },
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun ThemeOptionPill(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = modifier.height(44.dp),
        shape = RoundedCornerShape(14.dp),
        color = if (selected) colors.primaryContainer else colors.surfaceContainerLow,
        contentColor = if (selected) colors.primary else colors.onSurfaceVariant,
        border = BorderStroke(
            width = if (selected) 1.5.dp else 1.dp,
            color = if (selected) colors.primary.copy(alpha = 0.55f) else colors.outlineVariant,
        ),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            )
        }
    }
}
