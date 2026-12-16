package com.schooldb.support

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertHasNoClickAction
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.click
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.schooldb.mobile.ui.WorkspaceFilterChip
import com.schooldb.mobile.ui.WorkspacePanel
import com.schooldb.mobile.ui.theme.SchoolDbTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class WorkspacePanelTest {
    @get:Rule val composeRule = createComposeRule()

    @Test fun panelAndFilterRetainInteractionInLightTheme() = exerciseControls(false)
    @Test fun panelAndFilterRetainInteractionInDarkTheme() = exerciseControls(true)

    private fun exerciseControls(dark: Boolean) {
        val enabled = mutableStateOf(true)
        val selected = mutableStateOf(false)
        var panelClicks = 0
        var filterClicks = 0
        composeRule.setContent {
            SchoolDbTheme(darkTheme = dark) {
                Column {
                    WorkspacePanel(
                        onClick = { panelClicks++ },
                        enabled = enabled.value,
                        modifier = Modifier.testTag("action-panel"),
                    ) { Text("Open student") }
                    WorkspacePanel(modifier = Modifier.testTag("read-only-panel")) {
                        Text("Attendance summary")
                    }
                    WorkspaceFilterChip(
                        selected = selected.value,
                        enabled = enabled.value,
                        onClick = { filterClicks++; selected.value = !selected.value },
                        label = { Text("Current year") },
                    )
                }
            }
        }
        composeRule.onNodeWithTag("read-only-panel").assertHasNoClickAction()
        composeRule.onNodeWithText("Attendance summary").assertExists()
        composeRule.onNodeWithTag("action-panel").assertIsEnabled().performClick()
        composeRule.onNodeWithText("Current year").performClick().assertIsSelected()
        composeRule.runOnIdle {
            assertEquals(1, panelClicks)
            assertEquals(1, filterClicks)
            enabled.value = false
        }
        composeRule.onNodeWithTag("action-panel").assertIsNotEnabled().performTouchInput { click() }
        composeRule.onNodeWithText("Current year").assertIsNotEnabled().performTouchInput { click() }
        composeRule.runOnIdle {
            assertEquals(1, panelClicks)
            assertEquals(1, filterClicks)
            assertEquals(true, selected.value)
        }
    }
}
