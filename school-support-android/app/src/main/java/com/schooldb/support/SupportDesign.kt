package com.schooldb.support

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.ConfirmationNumber
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

internal val Ink = Color(0xFF0F172A)
internal val Muted = Color(0xFF475569)
internal val Canvas = Color(0xFFF5F7FA)
internal val Indigo: Color
    @Composable get() = MaterialTheme.colorScheme.primary
internal val Line = Color(0xFFE2E8F0)
internal val Navy: Color
    @Composable get() = com.schooldb.mobile.ui.theme.LocalSchoolDocumentPrimary.current
internal val Violet: Color
    @Composable get() = MaterialTheme.colorScheme.tertiary
internal val SchoolGreen = Color(0xFF008B83)
internal val SchoolGold = SchoolBrand.accent
internal val SchoolRed = SchoolBrand.danger

@Composable
internal fun SupportTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit,
) {
    com.schooldb.mobile.ui.theme.SchoolDbTheme(darkTheme = darkTheme, content = content)
}

@Composable
internal fun BrandMark(modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(25.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.dp,
    ) {
        Image(
            painter = painterResource(SchoolBrand.logoRes),
            contentDescription = SchoolBrand.schoolName + " logo",
            modifier = Modifier.fillMaxSize().padding(3.dp),
            contentScale = ContentScale.Fit,
        )
    }
}

@Composable
internal fun SurfaceCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    com.schooldb.mobile.ui.WorkspacePanel(modifier = modifier) {
        Column(Modifier.padding(14.dp), content = content)
    }
}

@Composable
internal fun SectionTitle(title: String, subtitle: String?, modifier: Modifier = Modifier) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
        if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
internal fun Pill(label: String, tint: Color, modifier: Modifier = Modifier) {
    Row(
        modifier
            .background(tint.copy(alpha = 0.12f), RoundedCornerShape(8.dp))
            .padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(6.dp).background(tint, CircleShape))
        Spacer(Modifier.width(5.dp))
        Text(
            label,
            color = tint,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

internal fun statusTint(status: String): Color = when (status) {
    "RESOLVED", "CLOSED" -> Color(0xFF15976C)
    "IN_PROGRESS", "ASSIGNED" -> Color(0xFF365FC7)
    "WAITING" -> Color(0xFFBA7B1B)
    else -> Color(0xFF365FC7)
}

internal fun priorityTint(priority: String): Color = when (priority) {
    "URGENT" -> Color(0xFFCB4E48)
    "HIGH" -> Color(0xFFC97A2F)
    else -> Muted
}

/** Matches the main Android app's rounded, light gradient page headers. */
@Composable
internal fun SupportHeaderSurface(content: @Composable BoxScope.() -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 0.dp,
    ) {
        Column {
            Box(Modifier.fillMaxWidth(), content = content)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }
    }
}

@Composable
internal fun SupportHeaderAction(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    Surface(
        onClick = onClick,
        modifier = modifier.size(48.dp),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(0.5.dp, MaterialTheme.colorScheme.outlineVariant),
        shadowElevation = 0.dp,
    ) {
        Box(contentAlignment = Alignment.Center, content = content)
    }
}

@Composable
internal fun SupportPageHeading(title: String, subtitle: String, eyebrow: String = "SUPPORT WORKSPACE") {
    Column(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp)) {
        Text(eyebrow, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelSmall)
        Spacer(Modifier.height(6.dp))
        Text(title, modifier = Modifier.semantics { heading() }, color = MaterialTheme.colorScheme.onBackground, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(6.dp))
        Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
internal fun SupportEmptyState(title: String, message: String, icon: ImageVector = Icons.Outlined.ConfirmationNumber) {
    SurfaceCard(Modifier.fillMaxWidth()) {
        Column(Modifier.fillMaxWidth().padding(vertical = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.primaryContainer) {
                Icon(icon, null, Modifier.padding(16.dp).size(28.dp), tint = MaterialTheme.colorScheme.onPrimaryContainer)
            }
            Spacer(Modifier.height(16.dp))
            Text(title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
            Spacer(Modifier.height(6.dp))
            Text(message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        }
    }
}

@Composable
internal fun SupportNavigationDock(selected: String, admin: Boolean, unread: Int, onSelect: (String) -> Unit) {
    com.schooldb.mobile.ui.WorkspaceNavigation(
        destinations = listOf(
            com.schooldb.mobile.ui.WorkspaceDestination("Overview", "Home", Icons.Outlined.Dashboard),
            com.schooldb.mobile.ui.WorkspaceDestination("Tickets", "Tickets", Icons.Outlined.ConfirmationNumber),
            if (admin) com.schooldb.mobile.ui.WorkspaceDestination("Analytics", "Analytics", Icons.Outlined.BarChart)
            else com.schooldb.mobile.ui.WorkspaceDestination("Updates", "Updates", Icons.Outlined.Notifications, unread),
            com.schooldb.mobile.ui.WorkspaceDestination("Profile", "Profile", Icons.Outlined.Person),
        ),
        selected = selected,
        onSelect = onSelect,
    )
}
