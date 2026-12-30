package com.schooldb.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage

private fun schoolInitials(name: String): String {
    val words = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        words.isEmpty() -> "SD"
        words.size == 1 -> words[0].take(2).uppercase()
        else -> "${words[0].first()}${words[1].first()}".uppercase()
    }
}

@Composable
fun SchoolLogo(
    schoolName: String,
    imageUrl: String?,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
) {
    val colors = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(size * .28f)
    val cleanUrl = imageUrl?.trim()?.takeIf { it.isNotBlank() && it != "null" }
    var loaded by remember(cleanUrl) { mutableStateOf(false) }
    var failed by remember(cleanUrl) { mutableStateOf(cleanUrl == null) }
    val hasNetworkPath = LocalHasNetworkPath.current
    val initials = remember(schoolName) { schoolInitials(schoolName) }

    val isLight = colors.surface.luminance() > 0.5f
    val showImageBackground = cleanUrl != null && !failed
    Box(
        modifier = modifier
            .size(size)
            .clip(shape)
            .background(
                if (showImageBackground) {
                    Brush.linearGradient(listOf(Color.White, Color.White))
                } else if (isLight) {
                    Brush.linearGradient(
                        listOf(
                            Color.White,
                            colors.primaryContainer.copy(alpha = 0.55f),
                        ),
                    )
                } else {
                    Brush.linearGradient(
                        listOf(
                            colors.surfaceContainerHigh,
                            colors.primaryContainer.copy(alpha = 0.55f),
                        ),
                    )
                },
            )
            .border(
                width = 0.75.dp,
                color = if (isLight) colors.outlineVariant else Color.White.copy(alpha = 0.14f),
                shape = shape,
            ),
        contentAlignment = Alignment.Center,
    ) {
        if (!loaded || failed) {
            Text(
                text = initials,
                color = colors.primary,
                fontSize = (size.value * 0.34f).sp,
                fontWeight = FontWeight.Black,
                letterSpacing = (-0.5).sp,
                maxLines = 1,
            )
        }
        if (cleanUrl != null && !failed) {
            key(hasNetworkPath) {
                AsyncImage(
                    model = cleanUrl,
                    contentDescription = "$schoolName logo",
                    contentScale = ContentScale.Fit,
                    onSuccess = { loaded = true },
                    onError = { failed = true },
                    modifier = Modifier.fillMaxSize().padding(size * .08f),
                )
            }
        }
    }
}
