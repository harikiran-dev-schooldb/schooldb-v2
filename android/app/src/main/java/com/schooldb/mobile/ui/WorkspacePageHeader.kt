package com.schooldb.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp

/** One layout and typography for detail, form and settings pages across roles. */
@Composable
internal fun WorkspacePageHeader(
    title: @Composable () -> Unit,
    navigationIcon: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    actions: @Composable RowScope.() -> Unit = {},
) {
    val colors = MaterialTheme.colorScheme
    val isLight = colors.surface.luminance() > 0.5f
    val headerBrush = Brush.horizontalGradient(
        if (isLight) listOf(colors.primaryContainer, colors.surface)
        else listOf(colors.surfaceContainerHigh, colors.surface),
    )
    Column(modifier.fillMaxWidth()) {
        Surface(color = colors.surface, shadowElevation = if (isLight) 2.dp else 0.dp) {
            Column(Modifier.background(headerBrush)) {
                Row(
                    Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    navigationIcon()
                    Box(Modifier.weight(1f)) {
                        ProvideTextStyle(MaterialTheme.typography.headlineSmall, title)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), content = actions)
                }
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(2.dp)
                        .background(
                            Brush.horizontalGradient(
                                if (isLight) listOf(Color(0xFF1E3BB5), Color(0xFF2E54E4), Color(0xFF1E3BB5))
                                else listOf(Color(0xFF6F95FF), Color(0xFF8AA9FF), Color(0xFF6F95FF)),
                            ),
                        ),
                )
            }
        }
        OfflineDataBanner()
    }
}
