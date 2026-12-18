plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Número de versión: lo pone GitHub Actions en cada compilación.
val ddCode = (System.getenv("DD_VERSION_CODE") ?: "1").toInt()
val ddName = System.getenv("DD_VERSION_NAME") ?: "1.0.$ddCode"

android {
    namespace = "com.novalinegames.dripdash"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.novalinegames.dripdash" // permanente, no cambiar
        minSdk = 24
        targetSdk = 36
        versionCode = ddCode
        versionName = ddName
    }

    signingConfigs {
        create("release") {
            val ks = System.getenv("DD_KEYSTORE_FILE")
            if (ks != null) {
                storeFile = file(ks)
                storePassword = System.getenv("DD_KEYSTORE_PASS")
                keyAlias = "upload"
                keyPassword = System.getenv("DD_KEYSTORE_PASS")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { checkReleaseBuilds = false }
}

dependencies {
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.1")
    // Inicio de sesión con Google (nativo)
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    // Anuncios con premio (AdMob)
    implementation("com.google.android.gms:play-services-ads:24.4.0")
}
