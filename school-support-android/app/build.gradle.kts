import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

val firebaseConfig = file("google-services.json")
if (firebaseConfig.exists()) {
    apply(plugin = "com.google.gms.google-services")
}

val clerkKey = providers.gradleProperty("CLERK_PUBLISHABLE_KEY")
    .orElse(providers.environmentVariable("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"))
    .orElse("").get()
val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("../android/keystore.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}
val productionClerkKey = keystoreProperties.getProperty("clerkProductionPublishableKey")
    ?: providers.environmentVariable("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY").orNull
    ?: ""

val apiBaseUrlOverride = providers.gradleProperty("SCHOOLDB_API_BASE_URL")
    .orElse(providers.environmentVariable("SCHOOLDB_API_BASE_URL"))
    .orNull
    ?.trim()
    ?.takeIf { it.isNotEmpty() }

fun apiBaseUrl(defaultUrl: String): String =
    (apiBaseUrlOverride ?: defaultUrl).trimEnd('/') + "/"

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

    if (keystorePropertiesFile.exists()) {
        signingConfigs {
            create("release") {
                storeFile = rootProject.file("../android/app/${keystoreProperties.getProperty("storeFile")}")
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    defaultConfig {
        applicationId = "com.schooldb.support"
        minSdk = 26
        targetSdk = 37
        versionCode = versionCodeOverride ?: trackedVersionCode
        versionName = "4.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "CLERK_PUBLISHABLE_KEY", "\"$clerkKey\"")
        buildConfigField("boolean", "FIREBASE_CONFIGURED", firebaseConfig.exists().toString())
        buildConfigField("boolean", "EMBEDDED_WORKSPACE", "false")
        resValue("string", "brand_app_name", "School Support")
    }

    buildTypes {
    getByName("debug") {
        resValue("bool", "uses_cleartext_traffic", "true")
        buildConfigField(
            "String",
            "API_BASE_URL",
            "\"${apiBaseUrl("http://10.0.2.2:3000/")}\""
        )
    }

    getByName("release") {
        resValue("bool", "uses_cleartext_traffic", "false")
        isMinifyEnabled = true
        isShrinkResources = true
        ndk.debugSymbolLevel = "SYMBOL_TABLE"
        proguardFiles(
            getDefaultProguardFile("proguard-android-optimize.txt"),
            "proguard-rules.pro",
        )
        if (keystorePropertiesFile.exists()) {
            signingConfig = signingConfigs.getByName("release")
        }
        buildConfigField(
            "String",
            "API_BASE_URL",
            "\"${apiBaseUrl("https://www.schooldb.co.in/")}\""
        )
        buildConfigField(
            "String",
            "CLERK_PUBLISHABLE_KEY",
            "\"$productionClerkKey\""
        )
    }
}

    // Reuse the exact original main SchoolDB theme and navigation in legacy builds.
    sourceSets {
        getByName("main") {
            kotlin.directories += rootProject.file("../android/support-workspace/src/main/java/com/schooldb/mobile").absolutePath
        }
    }

    buildFeatures { buildConfig = true; compose = true; resValues = true }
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
