package com.schooldb.mobile.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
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
        contentPadding = PaddingValues(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item { AdminHeading("Fee overview", dashboard?.academicYear?.let { "Collections and balances · $it" } ?: "Collections and balances") }
        dashboard?.collections?.let { fees ->
            item { AdminMetric("Collected this month", formatFeeAmount(fees.thisMonth), Modifier.fillMaxWidth(),
                description = "${fees.paymentCount} payments") }
            item { AdminMetric("Collected today", formatFeeAmount(fees.today), Modifier.fillMaxWidth()) }
            item { AdminMetric("Outstanding balance", formatFeeAmount(fees.outstanding), Modifier.fillMaxWidth(),
                description = "Unpaid assigned fees") }
        }
        item { AdminHeading("What would you like to review?") }
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                AdminActionRow(Lucide.BadgeIndianRupee, "Payment history",
                    "Search receipts and filter payments by date or academic year", onClick = onPayments)
            }
        }
        item {
            AdminCard(Modifier.fillMaxWidth()) {
                AdminActionRow(Lucide.ReceiptIndianRupee, "Outstanding fees",
                    "Find unpaid installments and overdue balances", onClick = onOutstanding)
            }
        }
        if (dashboard?.collections == null) item {
            Text("Open payment history or outstanding fees to see the selected academic year.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
