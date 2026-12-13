package com.schooldb.mobile

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.mutableStateOf
import com.schooldb.mobile.ui.ObserveConnectivity
import com.schooldb.mobile.ui.SchoolDbApp
import com.schooldb.mobile.ui.theme.SchoolDbTheme
import com.schooldb.mobile.auth.AuthViewModel

class MainActivity : ComponentActivity() {
    private val authViewModel: AuthViewModel by viewModels()
    private val openNotificationId = mutableStateOf<String?>(null)
    private val openNotificationDestination = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        openNotificationId.value = intent.getStringExtra("announcementId")
        openNotificationDestination.value = intent.getStringExtra("destination")
        if (intent.action == Intent.ACTION_VIEW) {
            authViewModel.completeGoogleSignIn(intent.data)
            intent.data = null
        }
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        setContent {
            SchoolDbTheme {
                ObserveConnectivity {
                    SchoolDbApp(
                        authViewModel = authViewModel,
                        openNotificationId = openNotificationId.value,
                        openNotificationDestination = openNotificationDestination.value,
                        onNotificationOpened = {
                            openNotificationId.value = null
                            openNotificationDestination.value = null
                        },
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == Intent.ACTION_VIEW) {
            authViewModel.completeGoogleSignIn(intent.data)
            return
        }
        setIntent(intent)
        openNotificationId.value = intent.getStringExtra("announcementId")
        openNotificationDestination.value = intent.getStringExtra("destination")
    }
}
