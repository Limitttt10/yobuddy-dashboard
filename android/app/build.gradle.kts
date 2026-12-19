plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The build number from GitHub Actions, so each new app file installs over the last one.
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
val keystorePath: String? = System.getenv("YOBUDDY_KEYSTORE")
val keystorePassword: String? = System.getenv("YOBUDDY_KEYSTORE_PASSWORD")

android {
    namespace = "com.yobuddy.dashboard"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.yobuddy.dashboard"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    signingConfigs {
        if (keystorePath != null && keystorePassword != null) {
            create("yobuddy") {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = "yobuddy"
                keyPassword = keystorePassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("yobuddy") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
}
