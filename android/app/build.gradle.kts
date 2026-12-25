import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

val firebaseConfigFile = file("google-services.json")
if (firebaseConfigFile.exists()) {
    apply(plugin = "com.google.gms.google-services")
}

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
val legacySupportVersionCode = rootProject.file("../school-support-android/.version-code").readText().trim().toInt()
val trackedVersionCodeFile = rootProject.file(".version-code")
val trackedVersionCode = trackedVersionCodeFile
    .takeIf { it.isFile }
    ?.readText()
    ?.trim()
    ?.toIntOrNull()

require(trackedVersionCode != null && trackedVersionCode > 0) {
    "${trackedVersionCodeFile.path} must contain a positive integer version code."
}

val unifiedVersionCode: Int = versionCodeOverride ?: requireNotNull(trackedVersionCode)
require(unifiedVersionCode > legacySupportVersionCode) {
    "Unified SchoolDB version code must exceed the legacy Support version code ($legacySupportVersionCode)."
}

android {
    namespace = "com.schooldb.mobile"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.schooldb.support"
        minSdk = 26
        targetSdk = 37
        versionCode = unifiedVersionCode
        versionName = "4.1.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField(
            "String",
            "CLERK_PUBLISHABLE_KEY",
            "\"$clerkDevelopmentPublishableKey\""
        )
        buildConfigField("boolean", "FIREBASE_CONFIGURED", firebaseConfigFile.exists().toString())
    }

    if (keystorePropertiesFile.exists()) {
        signingConfigs {
            create("release") {
                storeFile = file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        getByName("debug") {
            buildConfigField(
                "String",
                "CLERK_PUBLISHABLE_KEY",
                "\"$debugClerkPublishableKey\""
            )
            buildConfigField(
                "String",
                "API_BASE_URL",
                "\"$debugApiBaseUrl\""
            )
        }

        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            ndk.debugSymbolLevel = "SYMBOL_TABLE"
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            buildConfigField(
                "String",
                "API_BASE_URL",
                "\"${apiBaseUrl(productionApiBaseUrl)}\""
            )
            buildConfigField(
                "String",
                "CLERK_PUBLISHABLE_KEY",
                "\"$clerkProductionPublishableKey\""
            )

            if (keystorePropertiesFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    implementation(project(":support-workspace"))

    val composeBom = platform("androidx.compose:compose-bom:2026.08.00")
    val firebaseBom = platform("com.google.firebase:firebase-bom:34.19.0")

    implementation(composeBom)
    implementation(firebaseBom)
    androidTestImplementation(composeBom)

    implementation("androidx.activity:activity-compose:1.13.0")
    // Ensure Fragment >= 1.3.0 for ActivityResult APIs (Play In-App Updates) so lintVitalRelease passes.
    implementation("androidx.fragment:fragment:1.5.7")
    implementation("androidx.core:core-ktx:1.19.1")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("com.composables:icons-lucide-cmp:2.2.1")
    implementation("io.coil-kt.coil3:coil-compose:3.6.3")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.6.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.0")
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    implementation("com.clerk:clerk-android-api:1.2.1")
    implementation("com.google.firebase:firebase-messaging")
    implementation("com.google.android.play:app-update-ktx:2.1.0")
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-exoplayer-hls:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")

    debugImplementation("androidx.compose.ui:ui-tooling")
    debugImplementation("androidx.compose.ui:ui-test-manifest")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20260814")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    // Avoid older transitive Espresso versions using hidden InputManager APIs.
    androidTestImplementation("androidx.test.espresso:espresso-core:3.7.0")
}
