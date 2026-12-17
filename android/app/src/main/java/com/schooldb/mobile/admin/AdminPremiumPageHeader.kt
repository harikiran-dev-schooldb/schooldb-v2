package com.schooldb.mobile.admin

import android.app.Activity
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import com.composables.icons.lucide.ArrowLeft
import com.composables.icons.lucide.Lucide
import com.schooldb.mobile.ui.OfflineDataBanner

@Composable
internal fun AdminPremiumPageHeader(
    title: String,
    subtitle: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    eyebrow: String = "",
    backEnabled: Boolean = true,
    actionIcon: ImageVector? = null,
    actionDescription: String = "Page action",
    actionEnabled: Boolean = true,
    onAction: (() -> Unit)? = null,
) {
    AdminLightStatusBarEffect()
    com.schooldb.mobile.ui.WorkspacePageHeader(
        modifier = modifier,
        navigationIcon = {
            AdminPremiumHeaderButton(onClick = onBack, enabled = backEnabled, contentDescription = "Back") {
                Icon(Lucide.ArrowLeft, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
            }
        },
        title = {
            Column {
                if (eyebrow.isNotBlank()) Text(eyebrow, color = MaterialTheme.colorScheme.primary,
                    style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineSmall,
                    maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (subtitle.isNotBlank()) Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        },
        actions = {
            if (actionIcon != null && onAction != null) {
                AdminPremiumHeaderButton(onClick = onAction, enabled = actionEnabled, contentDescription = actionDescription) {
                    Icon(actionIcon, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                }
            }
        },
    )
}

@Composable
internal fun AdminPremiumHeaderButton(
    onClick: () -> Unit,
    contentDescription: String,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.size(48.dp).semantics { this.contentDescription = contentDescription },
        shape = MaterialTheme.shapes.medium,
        color = if (enabled) MaterialTheme.colorScheme.surfaceContainer else MaterialTheme.colorScheme.surfaceContainerLow,
        contentColor = MaterialTheme.colorScheme.primary,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = if (enabled) 0.65f else 0.3f)),
        shadowElevation = if (enabled) 1.dp else 0.dp,
    ) {
        Box(contentAlignment = Alignment.Center) { content() }
    }
}

@Composable
internal fun AdminLightStatusBarEffect() {
    val view = LocalView.current
    val lightSurface = MaterialTheme.colorScheme.surface.luminance() > 0.5f
    DisposableEffect(view, lightSurface) {
        val window = (view.context as? Activity)?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        val previous = controller?.isAppearanceLightStatusBars
        controller?.isAppearanceLightStatusBars = lightSurface
        onDispose {
            if (previous != null) controller.isAppearanceLightStatusBars = previous
        }
    }
}

internal val AdminWebIndigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
internal val AdminWebNavy: Color
    @Composable get() = MaterialTheme.colorScheme.onSurface
internal val AdminWebSlate: Color
    @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
internal val AdminWebBorder: Color
    @Composable get() = MaterialTheme.colorScheme.outlineVariant
internal val AdminWebTint: Color
    @Composable get() = MaterialTheme.colorScheme.primaryContainer

