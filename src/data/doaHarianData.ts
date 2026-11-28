import { DoaHarianCategory, DoaHarianItem } from '../types/islamic';

export const DOA_HARIAN_CATEGORIES: DoaHarianCategory[] = [
  'Semua',
  'Makan & Minum',
  'Tidur & Bangun',
  'Rumah & Perjalanan',
  'Masjid & Thaharah',
  'Ilmu & Keberkahan'
];

export const DOA_HARIAN_LIST: DoaHarianItem[] = [
  {
    id: 'doa-sebelum-makan',
    title: 'Doa Sebelum Makan',
    category: 'Makan & Minum',
    arabic: 'اَللّٰهُمَّ بَارِكْ لَنَا فِيْمَا رَزَقْتَنَا وَقِنَا عَذَابَ النَّارِ، بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
    latin: 'Allâhumma bârik lanâ fîmâ razaqtanâ wa qinâ ‘adzâban nâr. Bismillâhir-rahmânir-rahîm.',
    translation: 'Ya Allah, berkahilah kami dalam rezeki yang telah Engkau berikan kepada kami dan peliharalah kami dari siksa api neraka. Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang.',
    source: 'Al-Adzkar Imam Nawawi · HR. Ibnu Sunni',
    adabNote: 'Disunnahkan mencuci kedua tangan, duduk dengan tawadhu, menggunakan tangan kanan, serta mengambil makanan yang terdekat.'
  },
  {
    id: 'doa-sesudah-makan',
    title: 'Doa Sesudah Makan',
    category: 'Makan & Minum',
    arabic: 'اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِيْنَ',
    latin: 'Alhamdulillâhil ladzî ath‘amanâ wa saqânâ wa ja‘alanâ muslimîn.',
    translation: 'Segala puji bagi Allah yang telah memberi makan kami dan memberi minum kami, serta menjadikan kami termasuk golongan orang-orang Muslim.',
    source: 'HR. Abu Dawud & At-Tirmidzi',
    adabNote: 'Menyisihkan sisa makanan di piring agar tidak mubadzir dan bersyukur atas nikmat rezeki.'
  },
  {
    id: 'doa-lupa-basmalah-makan',
    title: 'Doa Ketika Lupa Membaca Basmalah di Awal Makan',
    category: 'Makan & Minum',
    arabic: 'بِسْمِ اللّٰهِ أَوَّلَهُ وَآخِرَهُ',
    latin: 'Bismillâhi awwalahu wa âkhirahu.',
    translation: 'Dengan menyebut nama Allah pada awalnya dan pada akhirnya.',
    source: 'HR. Abu Dawud & At-Tirmidzi (Hadits Hasan Shahih)',
    adabNote: 'Segera dibaca saat teringat di tengah-tengah makan agar makanan tetap diberkahi.'
  },
  {
    id: 'doa-sebelum-tidur',
    title: 'Doa Sebelum Tidur',
    category: 'Tidur & Bangun',
    arabic: 'بِاسْمِكَ اللّٰهُمَّ أَحْيَا وَبِاسْمِكَ أَمُوْتُ',
    latin: 'Bismikallâhumma ahyâ wa bismika amût.',
    translation: 'Dengan menyebut nama-Mu ya Allah aku hidup, dan dengan menyebut nama-Mu aku mati.',
    source: 'HR. Al-Bukhari & Muslim',
    adabNote: 'Disunnahkan berwudhu sebelum tidur, berbaring miring ke sisi kanan, serta membaca Ayat Kursi dan surat Al-Ikhlas, Al-Falaq, An-Nas.'
  },
  {
    id: 'doa-bangun-tidur',
    title: 'Doa Bangun Tidur',
    category: 'Tidur & Bangun',
    arabic: 'اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُوْرُ',
    latin: 'Alhamdulillâhil ladzî ahyânâ ba‘da mâ amâtanâ wa ilaihin nusyûr.',
    translation: 'Segala puji bagi Allah yang telah menghidupkan kami kembali setelah mematikan (menidurkan) kami, dan kepada-Nya lah tempat kebangkitan.',
    source: 'HR. Al-Bukhari',
    adabNote: 'Segera mengusap wajah dari rasa kantuk, membaca doa bangun tidur, dan bersiwak atau membersihkan mulut.'
  },
  {
    id: 'doa-mimpi-buruk',
    title: 'Doa Ketika Terjaga atau Mengalami Mimpi Buruk',
    category: 'Tidur & Bangun',
    arabic: 'أَعُوْذُ بِكَلِمَاتِ اللّٰهِ التَّامَّاتِ مِنْ غَضَبِهِ وَعِقَابِهِ وَشَرِّ عِبَادِهِ وَمِنْ هَمَزَاتِ الشَّيَاطِيْنِ وَأَنْ يَحْضُرُوْنِ',
    latin: 'A‘ûdzu bikalimâtillâhit tâmmâti min ghadhabihi wa ‘iqâbihi wa syarri ‘ibâdihi wa min hamazâtisy syayâthîni wa an yahdhurûn.',
    translation: 'Aku berlindung dengan kalimat-kalimat Allah yang sempurna dari murka-Nya, siksa-Nya, kejahatan hamba-hamba-Nya, dan dari bisikan setan serta dari kehadiran mereka kepadaku.',
    source: 'HR. Abu Dawud & At-Tirmidzi',
    adabNote: 'Disunnahkan mengubah posisi tidur ke sisi sebaliknya dan tidak menceritakan mimpi buruk tersebut kepada orang lain.'
  },
  {
    id: 'doa-keluar-rumah',
    title: 'Doa Keluar Rumah / Kamar Pondok',
    category: 'Rumah & Perjalanan',
    arabic: 'بِسْمِ اللّٰهِ تَوَكَّلْتُ عَلَى اللّٰهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ',
    latin: 'Bismillâhi tawakkaltu ‘alallâh, lâ haula wa lâ quwwata illâ billâh.',
    translation: 'Dengan menyebut nama Allah, aku bertawakkal kepada Allah. Tiada daya dan kekuatan kecuali dengan pertolongan Allah.',
    source: 'HR. Abu Dawud & At-Tirmidzi',
    adabNote: 'Melangkahkan kaki kiri terlebih dahulu saat keluar rumah disertai niat melangkah untuk kebaikan atau menuntut ilmu.'
  },
  {
    id: 'doa-masuk-rumah',
    title: 'Doa Masuk Rumah / Asrama',
    category: 'Rumah & Perjalanan',
    arabic: 'بِسْمِ اللّٰهِ وَلَجْنَا وَبِسْمِ اللّٰهِ خَرَجْنَا وَعَلَى اللّٰهِ رَبِّنَا تَوَكَّلْنَا',
    latin: 'Bismillâhi walajnâ, wa bismillâhi kharajnâ, wa ‘alallâhi Rabbinâ tawakkalnâ.',
    translation: 'Dengan nama Allah kami masuk, dengan nama Allah kami keluar, dan kepada Allah Tuhan kami, kami bertawakkal.',
    source: 'HR. Abu Dawud',
    adabNote: 'Setelah membaca doa ini, disunnahkan mengucapkan salam ("Assalamu\'alaikum") kepada penghuni rumah atau kamar.'
  },
  {
    id: 'doa-naik-kendaraan',
    title: 'Doa Naik Kendaraan & Perjalanan Safar',
    category: 'Rumah & Perjalanan',
    arabic: 'سُبْحَانَ الَّذِيْ سَخَّرَ لَنَا هٰذَا وَمَا كُنَّا لَهُ مُقْرِنِيْنَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُوْنَ',
    latin: 'Subhânal ladzî sakhkhara lanâ hâdzâ wa mâ kunnâ lahû muqrinîn, wa innâ ilâ Rabbinâ lamunqalibûn.',
    translation: 'Mahasuci Dzat yang telah menundukkan (kendaraan) ini bagi kami, padahal sebelumnya kami tidak mampu menguasainya, dan sesungguhnya kami akan kembali kepada Tuhan kami.',
    source: 'QS. Az-Zukhruf: 13–14 · HR. Muslim',
    adabNote: 'Awali dengan membaca Bismillah saat meletakkan kaki di kendaraan dan Alhamdulillah tiga kali sebelum membaca doa ini.'
  },
  {
    id: 'doa-masuk-masjid',
    title: 'Doa Masuk Masjid',
    category: 'Masjid & Thaharah',
    arabic: 'اَللّٰهُمَّ اغْفِرْ لِيْ ذُنُوْبِيْ وَافْتَحْ لِيْ أَبْوَابَ رَحْمَتِكَ',
    latin: 'Allâhummaghfir lî dzunûbî waftah lî abwâba rahmatik.',
    translation: 'Ya Allah, ampunilah dosa-dosaku dan bukakanlah untukku pintu-pintu rahmat-Mu.',
    source: 'HR. Muslim & Ibnu Majah',
    adabNote: 'Didahului melangkahkan kaki kanan, bershalawat kepada Nabi ﷺ, serta berniat i\'tikaf selama berada di dalam masjid.'
  },
  {
    id: 'doa-keluar-masjid',
    title: 'Doa Keluar Masjid',
    category: 'Masjid & Thaharah',
    arabic: 'اَللّٰهُمَّ اغْفِرْ لِيْ ذُنُوْبِيْ وَافْتَحْ لِيْ أَبْوَابَ فَضْلِكَ',
    latin: 'Allâhummaghfir lî dzunûbî waftah lî abwâba fadhlik.',
    translation: 'Ya Allah, ampunilah dosa-dosaku dan bukakanlah untukku pintu-pintu karunia-Mu.',
    source: 'HR. Muslim & Ibnu Majah',
    adabNote: 'Melangkahkan kaki kiri terlebih dahulu saat keluar dari pintu masjid dan memakai alas kaki mulai dari kaki kanan.'
  },
  {
    id: 'doa-masuk-kamar-mandi',
    title: 'Doa Masuk Kamar Mandi (WC)',
    category: 'Masjid & Thaharah',
    arabic: 'بِسْمِ اللّٰهِ، اَللّٰهُمَّ إِنِّيْ أَعُوْذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ',
    latin: 'Bismillâh, Allâhumma innî a‘ûdzu bika minal khubutsi wal khabâ’its.',
    translation: 'Dengan nama Allah. Ya Allah, sesungguhnya aku berlindung kepada-Mu dari gangguan setan laki-laki dan setan perempuan.',
    source: 'HR. Al-Bukhari & Muslim',
    adabNote: 'Dibaca sebelum melangkah masuk ke dalam kamar mandi dengan mendahulukan kaki kiri serta menutup kepala.'
  },
  {
    id: 'doa-keluar-kamar-mandi',
    title: 'Doa Keluar Kamar Mandi (WC)',
    category: 'Masjid & Thaharah',
    arabic: 'غُفْرَانَكَ، اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَذْهَبَ عَنِّي الْأَذَى وَعَافَانِيْ',
    latin: 'Ghufrânaka. Alhamdulillâhil ladzî adzhaba ‘annil adzâ wa ‘âfânî.',
    translation: 'Aku memohon ampunan-Mu. Segala puji bagi Allah yang telah menghilangkan kotoran (penyakit) dariku dan telah menyehatkanku.',
    source: 'HR. Abu Dawud, At-Tirmidzi & Ibnu Majah',
    adabNote: 'Melangkah keluar dengan mendahulukan kaki kanan.'
  },
  {
    id: 'doa-kedua-orang-tua',
    title: 'Doa untuk Kedua Orang Tua',
    category: 'Ilmu & Keberkahan',
    arabic: 'رَبِّ اغْفِرْ لِيْ وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِيْ صَغِيْرًا',
    latin: 'Rabbighfir lî wa liwâlidayya warhamhumâ kamâ rabbayânî shaghîrâ.',
    translation: 'Ya Tuhanku, ampunilah dosaku dan dosa kedua orang tuaku, serta sayangilah mereka sebagaimana mereka menyayangiku di waktu kecil.',
    source: 'QS. Al-Isra\': 24 · Amaliyah Bakda Salat',
    adabNote: 'Lazim dibaca oleh santri setiap selesai salat fardhu lima waktu bersama doa untuk para guru dan masyayikh.'
  },
  {
    id: 'doa-ilmu-bermanfaat',
    title: 'Doa Memohon Ilmu yang Bermanfaat & Rezeki Halal',
    category: 'Ilmu & Keberkahan',
    arabic: 'اَللّٰهُمَّ إِنِّيْ أَسْأَلُكَ عِلْمًا نَافِعًا وَرِزْقًا طَيِّبًا وَعَمَلًا مُتَقَبَّلًا',
    latin: 'Allâhumma innî as’aluka ‘ilman nâfi‘an, wa rizqan thayyiban, wa ‘amalan mutaqabbalan.',
    translation: 'Ya Allah, sesungguhnya aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang baik (halal), dan amal ibadah yang diterima.',
    source: 'HR. Ibnu Majah & Ahmad',
    adabNote: 'Sangat dianjurkan dibaca setiap pagi setelah salam salat Subuh sebelum memulai aktivitas belajar atau mengaji.'
  },
  {
    id: 'doa-sapu-jagat',
    title: 'Doa Kebaikan Dunia & Akhirat (Sapu Jagat)',
    category: 'Ilmu & Keberkahan',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    latin: 'Rabbanâ âtinâ fid-dunyâ hasanah, wa fil-âkhirati hasanah, wa qinâ ‘adzâban-nâr.',
    translation: 'Ya Tuhan kami, berikanlah kepada kami kebaikan di dunia dan kebaikan di akhirat, serta peliharalah kami dari siksa api neraka.',
    source: 'QS. Al-Baqarah: 201 · HR. Al-Bukhari & Muslim',
    adabNote: 'Doa yang paling sering dipanjatkan oleh Rasulullah ﷺ sebagai penutup setiap rangkaian munajat.'
  }
];
