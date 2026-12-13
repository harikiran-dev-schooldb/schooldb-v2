package com.schooldb.mobile

import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.schooldb.mobile.auth.SignInSchool
import com.schooldb.mobile.ui.SchoolPicker
import com.schooldb.mobile.ui.theme.SchoolDbTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class SchoolPickerTest {
    @get:Rule val composeRule = createComposeRule()

    @Test
    fun selectsSchoolByName() {
        var selected: SignInSchool? = null
        val school = SignInSchool("north-school", "North Public School")
        composeRule.setContent {
            SchoolDbTheme {
                SchoolPicker(
                    search = { name -> if (name == "North") listOf(school) else emptyList() },
                    onSelect = { selected = it },
                    onDismiss = {},
                )
            }
        }
        composeRule.onNodeWithText("School name").performTextInput("North")
        composeRule.waitUntil(timeoutMillis = 5_000) {
            composeRule.onAllNodesWithText("North Public School").fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithText("North Public School").performClick()
        composeRule.runOnIdle { assertEquals(school, selected) }
    }
}
