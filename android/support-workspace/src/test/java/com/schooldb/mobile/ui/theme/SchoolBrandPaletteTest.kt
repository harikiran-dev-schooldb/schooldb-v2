package com.schooldb.mobile.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.max
import kotlin.math.min

class SchoolBrandPaletteTest {
    @Test fun `only six digit hex colors are accepted`() {
        listOf(null, "", "red", "#fff", "#aabbccdd", "var(--primary)").forEach { assertNull(brandColor(it)) }
        assertNotNull(brandColor("#aBc123"))
    }
    @Test fun `light and dark school palettes preserve readable labels`() {
        listOf("#ffffff", "#000000", "#ffff00", "#8a1538", "#c79900", "#005522", "#7030a0").forEach { hex ->
            listOf(false, true).forEach { dark ->
                val result = readableBrand(checkNotNull(brandColor(hex)), dark)
                val foreground = if (dark) Color(0xFF0B1220) else Color.White
                val a = result.luminance(); val b = foreground.luminance()
                assertTrue("$hex dark=$dark", (max(a,b)+.05f)/(min(a,b)+.05f) >= 7f)
            }
        }
    }
}
