package com.schooldb.mobile

import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import android.content.Context
import android.content.ContextWrapper
import android.view.WindowManager
import com.schooldb.mobile.preferences.AppPreferences
import java.util.UUID
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MainActivitySmokeTest {
    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun applicationRootRenders() {
        composeRule.waitForIdle()
        composeRule.onRoot().fetchSemanticsNode()
    }

    @Test
    fun sensitiveContentIsProtectedFromScreenshots() {
        val flags = composeRule.activity.window.attributes.flags
        assertTrue(flags and WindowManager.LayoutParams.FLAG_SECURE != 0)
    }

    @Test
    fun firstSignInShowsSchoolSelectionBeforeAuthentication() {
        composeRule.onNodeWithText("Continue with Google").assertDoesNotExist()
        composeRule.onNodeWithText("Send WhatsApp code").assertDoesNotExist()
        composeRule.onNodeWithText("Sign in with email OTP").assertDoesNotExist()
        composeRule.onNodeWithText("School code").assertDoesNotExist()
        composeRule.onNodeWithText("Find your school").performClick()
        composeRule.onNodeWithText("School name").assertExists()
    }

    @Test
    fun rememberedSchoolReloadsFromStorageAndPrefillsSignIn() {
        val application = composeRule.activity.applicationContext
        val fixtureName = "school-code-test-${UUID.randomUUID()}"
        val fixture = object : ContextWrapper(application) {
            override fun getApplicationContext(): Context = this
            override fun getSharedPreferences(name: String, mode: Int) =
                application.getSharedPreferences(fixtureName, mode)
        }
        try {
            composeRule.runOnIdle {
                AppPreferences.initialize(fixture)
                AppPreferences.rememberSchoolCode("remembered-school", "Remembered School")
                AppPreferences.reset()
                AppPreferences.initialize(fixture)
            }
            assertEquals("remembered-school", AppPreferences.state.value.lastSchoolCode)
            composeRule.onNodeWithText("Remembered School").assertExists()
            composeRule.onNodeWithText("Continue with Google").assertExists()
            composeRule.onNodeWithText("Sign in with WhatsApp OTP").performScrollTo().performClick()
            composeRule.onNodeWithText("Send WhatsApp code").assertExists()
            composeRule.onNodeWithText("Hide WhatsApp OTP").performScrollTo().performClick()
            composeRule.onNodeWithText("Sign in with email OTP").performScrollTo().performClick()
            composeRule.onNodeWithText("Sign in with email").assertExists()
            composeRule.onNodeWithText("Remembered School").assertExists()
            composeRule.onNodeWithText("School code").assertDoesNotExist()
        } finally {
            composeRule.runOnIdle { AppPreferences.initialize(application) }
            application.deleteSharedPreferences(fixtureName)
        }
    }
}
