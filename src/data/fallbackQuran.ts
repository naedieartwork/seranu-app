import { SurahDetail, SurahSummary } from '../types/islamic';

export const FALLBACK_SURAH_LIST: SurahSummary[] = [
  {
    nomor: 1,
    nama: 'الفاتحة',
    namaLatin: 'Al-Fatihah',
    jumlahAyat: 7,
    tempatTurun: 'Mekah',
    arti: 'Pembukaan',
    deskripsi: 'Surat Al-Fatihah merupakan induk Al-Qur\'an (Ummul Kitab) yang terdiri atas 7 ayat dan wajib dibaca pada setiap rakaat salat.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/001.mp3'
    }
  },
  {
    nomor: 18,
    nama: 'الكهف',
    namaLatin: 'Al-Kahf',
    jumlahAyat: 110,
    tempatTurun: 'Mekah',
    arti: 'Penghuni-Penghuni Gua',
    deskripsi: 'Surat Al-Kahf sangat dianjurkan dibaca oleh umat Islam dan santri pada malam Jumat serta hari Jumat.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/018.mp3'
    }
  },
  {
    nomor: 36,
    nama: 'يس',
    namaLatin: 'Yasin',
    jumlahAyat: 83,
    tempatTurun: 'Mekah',
    arti: 'Yasin',
    deskripsi: 'Surat Yasin dikenal sebagai jantung Al-Qur\'an (Qalbul Qur\'an) yang rutin dibaca di pesantren dan majelis tahlil Nusantara.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/036.mp3'
    }
  },
  {
    nomor: 55,
    nama: 'الرحمن',
    namaLatin: 'Ar-Rahman',
    jumlahAyat: 78,
    tempatTurun: 'Madinah',
    arti: 'Yang Maha Pemurah',
    deskripsi: 'Surat Ar-Rahman mengingatkan manusia dan jin atas segala nikmat Allah yang tak terhingga.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/055.mp3'
    }
  },
  {
    nomor: 56,
    nama: 'الواقعة',
    namaLatin: 'Al-Waqi\'ah',
    jumlahAyat: 96,
    tempatTurun: 'Mekah',
    arti: 'Hari Kiamat',
    deskripsi: 'Surat Al-Waqi\'ah lazim diamalkan oleh para santri setelah salat Ashar atau Maghrib untuk keberkahan rezeki.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/056.mp3'
    }
  },
  {
    nomor: 67,
    nama: 'الملك',
    namaLatin: 'Al-Mulk',
    jumlahAyat: 30,
    tempatTurun: 'Mekah',
    arti: 'Kerajaan',
    deskripsi: 'Surat Al-Mulk (Tabarak) terdiri atas 30 ayat yang menjadi pelindung dari siksa kubur dan rutin dibaca sebelum tidur.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/067.mp3'
    }
  },
  {
    nomor: 112,
    nama: 'الإخلاص',
    namaLatin: 'Al-Ikhlas',
    jumlahAyat: 4,
    tempatTurun: 'Mekah',
    arti: 'Ikhlas',
    deskripsi: 'Surat Al-Ikhlas menegaskan kemurnian tauhid kepada Allah Yang Maha Esa.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/112.mp3'
    }
  },
  {
    nomor: 113,
    nama: 'الفلق',
    namaLatin: 'Al-Falaq',
    jumlahAyat: 5,
    tempatTurun: 'Mekah',
    arti: 'Waktu Subuh',
    deskripsi: 'Surat Al-Falaq adalah salah satu dari Al-Mu\'awwidzatain untuk memohon perlindungan kepada Allah.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/113.mp3'
    }
  },
  {
    nomor: 114,
    nama: 'الناس',
    namaLatin: 'An-Nas',
    jumlahAyat: 6,
    tempatTurun: 'Mekah',
    arti: 'Manusia',
    deskripsi: 'Surat An-Nas adalah surat penutup dalam mushaf Al-Qur\'an yang berisi doa perlindungan dari bisikan setan.',
    audioFull: {
      '05': 'https://equran.nos.wjv-1.neo.id/audio-full/Misyari-Rasyid-Al-Afasi/114.mp3'
    }
  }
];

export const FALLBACK_SURAH_DETAILS: Record<number, SurahDetail> = {
  1: {
    ...FALLBACK_SURAH_LIST[0],
    suratSelanjutnya: { nomor: 2, nama: 'البقرة', namaLatin: 'Al-Baqarah', jumlahAyat: 286 },
    suratSebelumnya: false,
    ayat: [
      {
        nomorAyat: 1,
        teksArab: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
        teksLatin: 'Bismillāhir-raḥmānir-raḥīm(i).',
        teksIndonesia: 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001001.mp3' }
      },
      {
        nomorAyat: 2,
        teksArab: 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَۙ',
        teksLatin: 'Al-ḥamdu lillāhi rabbil-‘ālamīn(a).',
        teksIndonesia: 'Segala puji bagi Allah, Tuhan seluruh alam,',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001002.mp3' }
      },
      {
        nomorAyat: 3,
        teksArab: 'الرَّحْمٰنِ الرَّحِيْمِۙ',
        teksLatin: 'Ar-raḥmānir-raḥīm(i).',
        teksIndonesia: 'Yang Maha Pengasih, Maha Penyayang,',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001003.mp3' }
      },
      {
        nomorAyat: 4,
        teksArab: 'مٰلِكِ يَوْمِ الدِّيْنِۗ',
        teksLatin: 'Māliki yaumid-dīn(i).',
        teksIndonesia: 'Pemilik hari pembalasan.',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001004.mp3' }
      },
      {
        nomorAyat: 5,
        teksArab: 'اِيَّاكَ نَعْبُدُ وَاِيَّاكَ نَسْتَعِيْنُۗ',
        teksLatin: 'Iyyāka na‘budu wa iyyāka nasta‘īn(u).',
        teksIndonesia: 'Hanya kepada Engkaulah kami menyembah dan hanya kepada Engkaulah kami mohon pertolongan.',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001005.mp3' }
      },
      {
        nomorAyat: 6,
        teksArab: 'اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيْمَۙ',
        teksLatin: 'Ihdinaṣ-ṣirāṭal-mustaqīm(a).',
        teksIndonesia: 'Tunjukilah kami jalan yang lurus,',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001006.mp3' }
      },
      {
        nomorAyat: 7,
        teksArab: 'صِرَاطَ الَّذِيْنَ اَنْعَمْتَ عَلَيْهِمْ ەۙ غَيْرِ الْمَغْضُوْبِ عَلَيْهِمْ وَلَا الضَّاۤلِّيْنَ ࣖ',
        teksLatin: 'Ṣirāṭal-lażīna an‘amta ‘alaihim, gairil-magḍūbi ‘alaihim wa laḍ-ḍāllīn(a).',
        teksIndonesia: '(yaitu) jalan orang-orang yang telah Engkau beri nikmat kepadanya; bukan (jalan) mereka yang dimurkai, dan bukan (pula jalan) mereka yang sesat.',
        audio: { '05': 'https://equran.nos.wjv-1.neo.id/audio-partial/Misyari-Rasyid-Al-Afasi/001007.mp3' }
      }
    ]
  }
};
