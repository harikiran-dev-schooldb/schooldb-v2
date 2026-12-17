package com.schooldb.mobile.ui.theme

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.schooldb.mobile.admin.AdminLightStatusBarEffect
import com.schooldb.mobile.ui.OfflineDataBanner

/** Shared header for workspace detail pages. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun WebTopAppBar(
    title: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    navigationIcon: @Composable () -> Unit = {},
    actions: @Composable RowScope.() -> Unit = {},
    colors: TopAppBarColors = TopAppBarDefaults.topAppBarColors(),
) {
    AdminLightStatusBarEffect()
    com.schooldb.mobile.ui.WorkspacePageHeader(
        modifier = modifier,
        title = title,
        navigationIcon = {
            Surface(shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceContainerLow,
                contentColor = MaterialTheme.colorScheme.primary,
                border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                navigationIcon()
            }
        },
        actions = actions,
    )
}
