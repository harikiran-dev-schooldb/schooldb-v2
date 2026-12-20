# Clerk and Firebase publish consumer rules. Keep JSON models and coroutine
# continuations readable while allowing R8 to optimize the rest of the app.
-keepattributes Signature,InnerClasses,EnclosingMethod
-keepattributes RuntimeVisibleAnnotations,RuntimeInvisibleAnnotations,AnnotationDefault

# JSONObject repositories are accessed directly, not through reflection.
# Retain Firebase Messaging service callbacks invoked by the Android runtime.
-keep class com.schooldb.mobile.notifications.SchoolDbMessagingService { *; }
-keep class com.schooldb.mobile.notifications.PushRegistrationCleanup {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class com.schooldb.mobile.network.PendingActionWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}

# Embedded support reply worker is instantiated by WorkManager.
-keep class com.schooldb.support.tickets.SupportReplySync {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
