package com.schooldb.mobile

import android.app.Application
import com.clerk.api.Clerk
import com.schooldb.mobile.preferences.AppPreferences
import com.schooldb.mobile.notifications.PushNotificationManager
import com.schooldb.mobile.network.ApiResponseCache
import com.schooldb.mobile.network.PendingActionQueue

class SchoolDbApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Legacy Support workers must not unregister the unified Firebase installation.
        val workManager = androidx.work.WorkManager.getInstance(this)
        workManager.cancelUniqueWork("support-push-sync")
        workManager.cancelUniqueWork("support-push-sync-v2")
        AppPreferences.initialize(this)
        ApiResponseCache.initialize(this)
        PendingActionQueue.initialize(this)
        PushNotificationManager.initialize(this)
        if (BuildConfig.CLERK_PUBLISHABLE_KEY.isNotBlank()) {
            Clerk.initialize(this, publishableKey = BuildConfig.CLERK_PUBLISHABLE_KEY)
        }
    }
}
