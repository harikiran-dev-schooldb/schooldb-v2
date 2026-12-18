package com.schooldb.mobile.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.composables.icons.lucide.BadgeIndianRupee
import com.composables.icons.lucide.Lucide
import com.composables.icons.lucide.ReceiptIndianRupee
import java.text.NumberFormat
import java.util.Locale

private fun formatFeeAmount(value: Double): String = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("en-IN"))
    .apply { minimumFractionDigits = 0; maximumFractionDigits = 2 }
    .format(value)

/** A starting point for fee work; history filters never hide the collection position. */
@Composable
internal fun AdminFeesHub(
    dashboard: AdminDashboard?,
    modifier: Modifier = Modifier,
    onPayments: () -> Unit,
    onOutstanding: () -> Unit,
) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item { AdminHeading("Fee overview", dashboard?.academicYear?.let { "Collections and balances · $it" } ?: "Collections and balances") }
        dashboard?.collections?.let { fees ->
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    AdminMetric(
                        label = "This month",
                        value = formatFeeAmount(fees.thisMonth),
                        modifier = Modifier.weight(1f),
                        description = "${fees.paymentCount} payments",
                    )
                    AdminMetric(
                        label = "Today",
                        value = formatFeeAmount(fees.today),
                        modifier = Modifier.weight(1f),
                        description = "Received today",
                        accent = Color(0xFF059669),
                    )
                }
            }
            item {
                val efficiency = fees.efficiency.takeIf { it.isFinite() }?.coerceIn(0.0, 100.0) ?: 0.0
                AdminCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Outstanding balance", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            AdminBadge("${formatPercent(efficiency)} collected")
                        }
                        Text(
                            formatFeeAmount(fees.outstanding),
                            style = MaterialTheme.typography.headlineSmall.copy(fontFeatureSettings = "tnum"),
                            fontWeight = FontWeight.Bold,
                        )
                        LinearProgressIndicator(
                            progress = { (efficiency / 100.0).toFloat() },
                            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
                        )
                        Text(
                            "Unpaid assigned fees across active installments",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
        item { AdminHeading("Review records", modifier = Modifier.padding(top = 4.dp)) }
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                AdminActionRow(
                    icon = Lucide.BadgeIndianRupee,
                    title = "Payment history",
                    description = "Search receipts and filter by date or year",
                    onClick = onPayments,
                )
                HorizontalDivider(Modifier.padding(horizontal = 16.dp), color = MaterialTheme.colorScheme.outlineVariant)
                AdminActionRow(
                    icon = Lucide.ReceiptIndianRupee,
                    title = "Outstanding fees",
                    description = "Find unpaid installments and overdue balances",
                    accent = Color(0xFFD97706),
                    onClick = onOutstanding,
                )
            }
        }
        if (dashboard?.collections == null) item {
            Text(
                "Open payment history or outstanding fees to see the selected academic year.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
