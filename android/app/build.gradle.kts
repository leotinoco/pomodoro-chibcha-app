plugins {
    id("com.android.application")
}

// Para probar contra un servidor local: -PbaseUrl=http://10.0.2.2:3000
val baseUrl = providers.gradleProperty("baseUrl").getOrElse("https://pomodoro.chibcha.club")

android {
    namespace = "club.chibcha.pomodoro"
    compileSdk = 37

    defaultConfig {
        applicationId = "club.chibcha.pomodoro"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "BASE_URL", "\"$baseUrl\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            // APK para instalar a mano, no para Play Store: basta la clave de
            // este PC (~/.android/debug.keystore). Las actualizaciones deben
            // firmarse con la misma.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.browser:browser:1.10.0")
    implementation("androidx.core:core:1.20.0")
    implementation("androidx.webkit:webkit:1.18.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517")
}
