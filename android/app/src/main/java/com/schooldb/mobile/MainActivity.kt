package com.schooldb.mobile

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.schooldb.mobile.auth.AuthViewModel
import com.schooldb.mobile.preferences.AppPreferences
import com.schooldb.mobile.preferences.ThemeModePreference
import com.schooldb.mobile.ui.ObserveConnectivity
import com.schooldb.mobile.ui.SchoolDbApp
import com.schooldb.mobile.ui.SchoolDbUpdateController
import com.schooldb.mobile.ui.UpdateReadyBanner
import com.schooldb.mobile.ui.theme.SchoolBrandingTheme

class MainActivity : ComponentActivity() {
    private val authViewModel: AuthViewModel by viewModels()
    private val openNotificationId = mutableStateOf<String?>(null)
    private val openNotificationDestination = mutableStateOf<String?>(null)
    private lateinit var updateController: SchoolDbUpdateController

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        updateController = SchoolDbUpdateController(this)
        updateController.start()
        openNotificationId.value = intent.getStringExtra("announcementId")
        openNotificationDestination.value = intent.getStringExtra("destination")
        intent.removeExtra("announcementId")
        intent.removeExtra("destination")
        if (intent.action == Intent.ACTION_VIEW) {
            if (intent.data?.host == "auth") {
                authViewModel.completeGoogleSignIn(intent.data)
            }
            intent.data = null
        }
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        setContent {
            val prefs by AppPreferences.state.collectAsStateWithLifecycle()
            val updateReady by updateController.updateReady.collectAsStateWithLifecycle()
            val systemDark = isSystemInDarkTheme()
            val darkTheme = when (prefs.themeMode) {
                ThemeModePreference.SYSTEM -> systemDark
                ThemeModePreference.LIGHT -> false
                ThemeModePreference.DARK -> true
            }
            LaunchedEffect(darkTheme) {
                val style = if (darkTheme) {
                    SystemBarStyle.dark(Color.TRANSPARENT)
                } else {
                    SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
                }
                enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = style)
            }
            SchoolBrandingTheme(schoolSlug = prefs.lastSchoolCode, apiBaseUrl = BuildConfig.API_BASE_URL, darkTheme = darkTheme) {
                ObserveConnectivity {
                    Box(Modifier.fillMaxSize()) {
                        SchoolDbApp(
                            authViewModel = authViewModel,
                            openNotificationId = openNotificationId.value,
                            openNotificationDestination = openNotificationDestination.value,
                            onNotificationOpened = {
                                openNotificationId.value = null
                                openNotificationDestination.value = null
                            },
                        )
                        UpdateReadyBanner(
                            visible = updateReady,
                            onRestart = updateController::completeUpdate,
                            onDismiss = updateController::dismissBanner,
                            modifier = Modifier.align(Alignment.BottomCenter),
                        )
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::updateController.isInitialized) {
            updateController.onResume()
        }
    }

    override fun onDestroy() {
        if (::updateController.isInitialized) {
            updateController.stop()
        }
        super.onDestroy()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == Intent.ACTION_VIEW) {
            if (intent.data?.host == "auth") {
                authViewModel.completeGoogleSignIn(intent.data)
            }
            return
        }
        setIntent(intent)
        openNotificationId.value = intent.getStringExtra("announcementId")
        openNotificationDestination.value = intent.getStringExtra("destination")
        intent.removeExtra("announcementId")
        intent.removeExtra("destination")
    }
}
