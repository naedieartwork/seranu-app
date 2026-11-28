export interface KotlinFileSnippet {
  filename: string;
  title: string;
  description: string;
  code: string;
}

export const KOTLIN_COMPOSE_FILES: KotlinFileSnippet[] = [
  {
    filename: 'ui/theme/Theme.kt',
    title: 'Material 3 Deep Emerald & Soft Gold Theme',
    description: 'Konfigurasi warna Deep Emerald (#061A14), Soft Gold (#D4AF37), dan tipografi Amiri + Plus Jakarta Sans pada Jetpack Compose Material 3.',
    code: `package id.seranu.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val DeepEmeraldBg = Color(0xFF061A14)
val EmeraldSurface = Color(0xFF0B2920)
val EmeraldCard = Color(0xFF10362A)
val SoftGold = Color(0xFFD4AF37)
val SoftGoldLight = Color(0xFFE6C762)
val CreamWhite = Color(0xFFF7F4EB)
val CreamMuted = Color(0xFFB7C4BC)

private val SeranuColorScheme = darkColorScheme(
    primary = SoftGold,
    onPrimary = DeepEmeraldBg,
    primaryContainer = EmeraldCard,
    onPrimaryContainer = SoftGoldLight,
    secondary = Color(0xFF235342),
    onSecondary = CreamWhite,
    background = DeepEmeraldBg,
    onBackground = CreamWhite,
    surface = EmeraldSurface,
    onSurface = CreamWhite,
    surfaceVariant = EmeraldCard,
    onSurfaceVariant = CreamMuted,
    error = Color(0xFFE57373)
)

val SeranuTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 30.sp,
        color = CreamWhite
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        color = CreamWhite
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp,
        color = CreamWhite
    )
)

@Composable
fun SeranuTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SeranuColorScheme,
        typography = SeranuTypography,
        content = content
    )
}`
  },
  {
    filename: 'data/network/ApiService.kt',
    title: 'Retrofit API Service (Aladhan Kemenag RI & EQuran.id v2)',
    description: 'Antarmuka Retrofit untuk mengambil jadwal salat metode Kemenag RI (method=20) dan daftar 114 Surah Al-Qur\'an beserta audio murottal.',
    code: `package id.seranu.app.data.network

import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.Query

data class AladhanResponse(val code: Int, val data: AladhanData)
data class AladhanData(val timings: PrayerTimings, val date: AladhanDate)
data class PrayerTimings(
    val Imsak: String,
    val Fajr: String,
    val Sunrise: String,
    val Dhuhr: String,
    val Asr: String,
    val Maghrib: String,
    val Isha: String
)
data class AladhanDate(val readable: String, val hijri: HijriDateDto)
data class HijriDateDto(val day: String, val year: String, val month: HijriMonthDto)
data class HijriMonthDto(val number: Int, val en: String)

data class EquranListResponse(val code: Int, val data: List<SurahDto>)
data class EquranDetailResponse(val code: Int, val data: SurahDetailDto)

data class SurahDto(
    val nomor: Int,
    val nama: String,
    val namaLatin: String,
    val jumlahAyat: Int,
    val tempatTurun: String,
    val arti: String,
    val audioFull: Map<String, String>
)

data class AyatDto(
    val nomorAyat: Int,
    val teksArab: String,
    val teksLatin: String,
    val teksIndonesia: String,
    val audio: Map<String, String>
)

data class SurahDetailDto(
    val nomor: Int,
    val nama: String,
    val namaLatin: String,
    val jumlahAyat: Int,
    val tempatTurun: String,
    val arti: String,
    val audioFull: Map<String, String>,
    val ayat: List<AyatDto>
)

interface AladhanApiService {
    @GET("v1/timingsByCity")
    suspend fun getTimingsByCity(
        @Query("city") city: String = "Cirebon",
        @Query("country") country: String = "Indonesia",
        @Query("method") method: Int = 20 // Standar Kemenag RI
    ): AladhanResponse
}

interface EquranApiService {
    @GET("api/v2/surat")
    suspend fun getAllSurah(): EquranListResponse

    @GET("api/v2/surat/{nomor}")
    suspend fun getSurahDetail(@Path("nomor") nomor: Int): EquranDetailResponse
}`
  },
  {
    filename: 'MainActivity.kt',
    title: 'MainActivity, 4-Tab Scaffold & ExoPlayer Murottal Streaming',
    description: 'Implementasi Jetpack Compose Scaffold dengan Bottom Navigation Bar 4 Tab (Beranda, Al-Qur\'an, Kiblat, Panduan), kompas kiblat trigonometri bola, dan streaming audio Media3 ExoPlayer.',
    code: `package id.seranu.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import id.seranu.app.ui.theme.*
import kotlin.math.*

enum class MainTab(val title: String) {
    BERANDA("Beranda"),
    QURAN("Al-Qur'an"),
    KIBLAT("Kiblat"),
    PANDUAN("Panduan")
}

class MainActivity : ComponentActivity() {
    private lateinit var exoPlayer: ExoPlayer

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        exoPlayer = ExoPlayer.Builder(this).build()

        setContent {
            SeranuTheme {
                SeranuRootScreen(
                    onPlayStreamingUrl = { url ->
                        exoPlayer.setMediaItem(MediaItem.fromUri(url))
                        exoPlayer.prepare()
                        exoPlayer.play()
                    },
                    onPauseAudio = { exoPlayer.pause() }
                )
            }
        }
    }

    override fun onDestroy() {
        exoPlayer.release()
        super.onDestroy()
    }
}

fun calculateQiblaDegree(userLat: Double, userLng: Double): Double {
    val kaabaLat = Math.toRadians(21.422487)
    val kaabaLng = Math.toRadians(39.826206)
    val phi1 = Math.toRadians(userLat)
    val deltaLambda = kaabaLng - Math.toRadians(userLng)

    val y = sin(deltaLambda)
    val x = cos(phi1) * tan(kaabaLat) - sin(phi1) * cos(deltaLambda)
    return (Math.toDegrees(atan2(y, x)) + 360.0) % 360.0
}`
  },
  {
    filename: 'ui/panduan/DoaHarianScreen.kt',
    title: 'Modul Doa-Doa Harian (Pencarian & Filter Kategori)',
    description: 'Komponen Jetpack Compose Material 3 untuk modul Doa-Doa Harian pada tab Panduan lengkap dengan pencarian teks dan filter kategori.',
    code: `package id.seranu.app.ui.panduan

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.seranu.app.ui.theme.*

data class DoaHarian(
    val id: String,
    val title: String,
    val category: String,
    val arabic: String,
    val latin: String,
    val translation: String,
    val source: String
)

@Composable
fun DoaHarianSection(doaList: List<DoaHarian>) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Semua") }
    val categories = listOf("Semua", "Makan & Minum", "Tidur & Bangun", "Rumah & Perjalanan", "Masjid & Thaharah", "Ilmu & Keberkahan")

    val filtered = remember(searchQuery, selectedCategory, doaList) {
        doaList.filter { doa ->
            val matchCat = selectedCategory == "Semua" || doa.category == selectedCategory
            val q = searchQuery.trim().lowercase()
            val matchText = q.isEmpty() ||
                doa.title.lowercase().contains(q) ||
                doa.translation.lowercase().contains(q) ||
                doa.latin.lowercase().contains(q)
            matchCat && matchText
        }
    }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Cari Doa Sebelum Makan, Doa Tidur...") },
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp)
        )
        Spacer(modifier = Modifier.height(12.dp))
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(categories) { category ->
                FilterChip(
                    selected = selectedCategory == category,
                    onClick = { selectedCategory = category },
                    label = { Text(category) }
                )
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(filtered, key = { it.id }) { doa ->
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = EmeraldSurface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        Text(text = "\${doa.category} · \${doa.source}", color = SoftGold, fontSize = 12.sp)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(text = doa.title, style = MaterialTheme.typography.titleLarge)
                        Spacer(modifier = Modifier.height(14.dp))
                        Text(
                            text = doa.arabic,
                            fontSize = 26.sp,
                            lineHeight = 46.sp,
                            color = CreamWhite,
                            textAlign = TextAlign.End,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(text = doa.latin, color = SoftGold, fontSize = 14.sp)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(text = "Artinya: \\"\${doa.translation}\\"", color = CreamMuted, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}`
  }
];

