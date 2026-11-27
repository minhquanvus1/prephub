pluginManagement {
    repositories {
        // Google's Maven Central mirror first: shared CI/build IPs (Render) often get HTTP 429 from repo.maven.apache.org
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        gradlePluginPortal()
        mavenCentral()
    }
}

plugins {
    // Lets Gradle download the JDK 21 toolchain automatically if it isn't installed
    id("org.gradle.toolchains.foojay-resolver-convention") version "0.8.0"
}

rootProject.name = "prephub-api"
