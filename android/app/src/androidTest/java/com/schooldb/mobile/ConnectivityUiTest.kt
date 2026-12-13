package com.schooldb.mobile

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.schooldb.mobile.ui.LocalHasNetworkPath
import com.schooldb.mobile.ui.OfflineDataBanner
import com.schooldb.mobile.ui.theme.SchoolDbTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ConnectivityUiTest {
    @get:Rule val composeRule = createComposeRule()

    @Test
    fun networkWarningAppearsOnLossAndClearsOnRecovery() {
        val connected = mutableStateOf(true)
        val warning = "No network connection. Data may be out of date."
        composeRule.setContent {
            SchoolDbTheme {
                CompositionLocalProvider(LocalHasNetworkPath provides connected.value) {
                    OfflineDataBanner()
                }
            }
        }
        composeRule.onNodeWithText(warning).assertDoesNotExist()
        composeRule.runOnIdle { connected.value = false }
        composeRule.onNodeWithText(warning).assertExists()
        composeRule.runOnIdle { connected.value = true }
        composeRule.onNodeWithText(warning).assertDoesNotExist()
    }
}
