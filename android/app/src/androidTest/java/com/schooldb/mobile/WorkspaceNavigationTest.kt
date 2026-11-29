package com.schooldb.mobile

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertDoesNotExist
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.schooldb.mobile.ui.WorkspaceDestination
import com.schooldb.mobile.ui.WorkspaceNavigation
import com.schooldb.mobile.ui.theme.SchoolDbTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class WorkspaceNavigationTest {
    @get:Rule val composeRule = createComposeRule()

    @Test fun navigationUsesOnlyProvidedDestinationsAndUpdatesSelection() {
        val current = mutableStateOf("home")
        composeRule.setContent {
            SchoolDbTheme {
                WorkspaceNavigation(
                    destinations = listOf(
                        WorkspaceDestination("home", "Home", Icons.Outlined.Home),
                        WorkspaceDestination("notices", "Notices", Icons.Outlined.Notifications, 4),
                    ),
                    selected = current.value,
                    onSelect = { current.value = it },
                )
            }
        }
        composeRule.onNodeWithText("Home").assertIsSelected()
        composeRule.onNodeWithText("Attendance").assertDoesNotExist()
        composeRule.onNodeWithText("Notices").performClick()
        composeRule.onNodeWithText("Notices").assertIsSelected()
    }
}
