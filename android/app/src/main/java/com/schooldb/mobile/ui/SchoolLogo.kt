package com.schooldb.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.schooldb.mobile.R

@Composable
fun SchoolLogo(
    schoolName: String,
    imageUrl: String?,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
) {
    val shape = RoundedCornerShape(size * .28f)
    val fallback = painterResource(R.drawable.schooldb_logo_light)
    val hasNetworkPath = LocalHasNetworkPath.current

    Box(
        modifier = modifier
            .size(size)
            .clip(shape)
            .background(Color(0xFFF8FAFC)),
        contentAlignment = Alignment.Center,
    ) {
        key(hasNetworkPath) {
            AsyncImage(
                model = imageUrl?.takeIf(String::isNotBlank),
                contentDescription = "$schoolName logo",
                contentScale = ContentScale.Fit,
                placeholder = fallback,
                fallback = fallback,
                error = fallback,
                modifier = Modifier.fillMaxSize().padding(size * .08f),
            )
        }
    }
}
