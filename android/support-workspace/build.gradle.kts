import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Match the main application's endpoint and Clerk configuration.
val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("keystore.properties")

if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}

val clerkDevelopmentPublishableKey = providers.gradleProperty("CLERK_PUBLISHABLE_KEY")
    .orElse(providers.environmentVariable("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"))
    .orElse("")
    .get()

val clerkProductionPublishableKey = keystoreProperties
    .getProperty("clerkProductionPublishableKey")
    ?: providers.environmentVariable("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY").orNull
    ?: ""

val apiBaseUrlOverride = providers.gradleProperty("SCHOOLDB_API_BASE_URL")
    .orElse(providers.environmentVariable("SCHOOLDB_API_BASE_URL"))
    .orNull
    ?.trim()
    ?.takeIf { it.isNotEmpty() }

fun apiBaseUrl(defaultUrl: String): String =
    (apiBaseUrlOverride ?: defaultUrl).trimEnd('/') + "/"

val productionApiBaseUrl = "https://www.schooldb.co.in/"
val debugDefaultApiBaseUrl = if (clerkProductionPublishableKey.startsWith("pk_live_")) {
    productionApiBaseUrl
} else {
    "http://10.0.2.2:3000/"
}
val debugApiBaseUrl = apiBaseUrl(debugDefaultApiBaseUrl)
val debugClerkPublishableKey = if (debugApiBaseUrl == productionApiBaseUrl) {
    require(clerkProductionPublishableKey.startsWith("pk_live_")) {
        "A live Clerk publishable key is required when debug uses the production server."
    }
    clerkProductionPublishableKey
} else {
    clerkDevelopmentPublishableKey
}
val versionCodeOverride = providers.gradleProperty("VERSION_CODE")
    .orElse(providers.environmentVariable("VERSION_CODE"))
    .orNull
    ?.toIntOrNull()
val trackedVersionCodeFile = rootProject.file(".version-code")
val trackedVersionCode = trackedVersionCodeFile
    .takeIf { it.isFile }
    ?.readText()
    ?.trim()
    ?.toIntOrNull()

require(trackedVersionCode != null && trackedVersionCode > 0) {
    "${trackedVersionCodeFile.path} must contain a positive integer version code."
}


android {
    namespace = "com.schooldb.support"
    compileSdk = 37

    defaultConfig {
        minSdk = 26
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // Embedded push must use the host's registration lifecycle, not the
        // standalone application's Firebase register/unregister worker.
        buildConfigField("boolean", "FIREBASE_CONFIGURED", "false")
        buildConfigField("boolean", "EMBEDDED_WORKSPACE", "true")
        buildConfigField("int", "VERSION_CODE", (versionCodeOverride ?: trackedVersionCode).toString())
        buildConfigField("String", "VERSION_NAME", "\"0.4.0\"")
        resValue("string", "brand_app_name", "School Support")
    }

    buildTypes {
        getByName("debug") {
            buildConfigField("String", "CLERK_PUBLISHABLE_KEY", "\"$debugClerkPublishableKey\"")
            buildConfigField("String", "API_BASE_URL", "\"$debugApiBaseUrl\"")
        }
        getByName("release") {
            buildConfigField("String", "CLERK_PUBLISHABLE_KEY", "\"$clerkProductionPublishableKey\"")
            buildConfigField("String", "API_BASE_URL", "\"${apiBaseUrl(productionApiBaseUrl)}\"")
        }
    }

    // Compile the existing implementation without duplicating screens or
    // importing the standalone launcher, Application, provider or FCM service.
    sourceSets {
        getByName("main") {
            kotlin.directories += "../school-support-android/app/src/main/java".let { rootProject.file(it).absolutePath }
            res.srcDir(rootProject.file("../school-support-android/app/src/main/res"))
        }
        getByName("test") {
            kotlin.directories += "../school-support-android/app/src/test/java".let { rootProject.file(it).absolutePath }
        }
    }

    buildFeatures {
        buildConfig = true
        compose = true
        resValues = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.08.00")
    val firebaseBom = platform("com.google.firebase:firebase-bom:34.19.0")
    implementation(composeBom)
    implementation(firebaseBom)
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.core:core-ktx:1.19.1")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.0")
    implementation("androidx.profileinstaller:profileinstaller:1.4.1")
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    implementation("com.clerk:clerk-android-api:1.2.1")
    implementation("com.google.firebase:firebase-messaging")
    implementation("com.google.firebase:firebase-installations")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation(composeBom)
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    // Avoid older transitive Espresso versions using hidden InputManager APIs.
    androidTestImplementation("androidx.test.espresso:espresso-core:3.7.0")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
    debugImplementation("androidx.compose.ui:ui-tooling")
}

