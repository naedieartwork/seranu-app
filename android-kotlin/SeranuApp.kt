package id.seranu.app

import kotlin.math.*

/**
 * SERANU - Ruang Ibadah Nusantara (Aplikasi Android Native Islami Kotlin & Jetpack Compose Material 3)
 * Mencakup:
 * 1. Tab Beranda (Jadwal Salat Kemenag RI method=20 Aladhan API, Kalender Hijriah, Countdown, Mitra Resmi)
 * 2. Tab Al-Qur'an (114 Surah EQuran.id API v2, Detail Ayat Arab-Latin-Terjemah, Streaming Murottal ExoPlayer)
 * 3. Tab Kiblat (Kompas Arah Kiblat akurat berbasis Sensor & Koordinat Makkah 21.4225° N, 39.8262° E)
 * 4. Tab Panduan (Pustaka Fiqih & Doa Statis Lokal dengan Pencarian & Filter Kategori)
 */
object QiblaCalculator {
    private const val KAABA_LAT = 21.422487
    private const val KAABA_LNG = 39.826206

    fun calculateQiblaBearing(lat: Double, lng: Double): Double {
        val phi1 = Math.toRadians(lat)
        val phi2 = Math.toRadians(KAABA_LAT)
        val deltaLambda = Math.toRadians(KAABA_LNG - lng)

        val y = sin(deltaLambda)
        val x = cos(phi1) * tan(phi2) - sin(phi1) * cos(deltaLambda)
        return (Math.toDegrees(atan2(y, x)) + 360.0) % 360.0
    }
}
