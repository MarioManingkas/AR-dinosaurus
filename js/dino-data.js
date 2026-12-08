/**
 * ============================================================================
 * KONFIGURASI DATA DINOSAURUS & PLACEHOLDER AR (dino-data.js)
 * ============================================================================
 * File ini berisi semua data dinosaurus:
 * - Nama, Nama Ilmiah, Era, Diet, & Ukuran
 * - Model 3D (.glb) & Konfigurasi Animasi / Roar Sync
 * - Habitat 3D Prosedural & Partikel Atmosfer
 * - Skala Asli vs Manusia & Garis Waktu Mesozoikum
 * - Skenario Simulasi Berburu / Bertarung & Info Edukatif
 * - Titik Anatomi Interaktif & Kuis Observasi 3D
 * ============================================================================
 */

window.DINO_DATABASE = [
  {
    id: "trex",
    name: "Tyrannosaurus Rex",
    scientificName: "Tyrannosaurus rex",
    subtitle: "Raja Kadal Tirani",
    era: "Kapur Akhir (68–66 Juta Tahun Lalu)",
    zaman: "Mesozoikum (Era Dinosaurus)",
    appeared: "±68 Juta Tahun Lalu",
    extinction: "Punah sekitar 66 juta tahun lalu akibat tumbukan asteroid raksasa di Chicxulub (Meksiko) yang memicu musim dingin global, diperparah aktivitas vulkanik masif di India. Peristiwa kepunahan massal K-Pg ini memusnahkan seluruh dinosaurus non-burung.",
    diet: "Karnivora",
    size: "Panjang 12 m | Tinggi 4 m",
    weight: "8 - 14 Ton",

    // --- MARKER QR PATTERN ---
    marker: {
      type: "pattern",
      preset: null,
      barcodeValue: null,
      patternUrl: "assets/qr/pattern-T-rex%20qr-code.patt",
      imagePreview: "assets/qr/pattern-T-rex%20qr-code.png",
      description: "Pindai QR Marker T-Rex"
    },

    // --- 3D OBJECT & ANIMASI ---
    model: {
      url: "assets/T-Rex/t-rex.glb",
      scale: "0.16 0.16 0.16",
      position: "0 0.003 0.35",
      rotation: "0 -12 0",
      idleAnimation: "idle attack",
      roarAnimation: "Big roar step"
    },

    // --- HABITAT 3D & PARTIKEL ---
    habitat: {
      enabled: true,
      type: "cretaceous_forest",
      label: "Hutan & Dataran Kapur Akhir",
      groundColor: "#3d3326",
      accentColor: "#4f6237",
      particleType: "leaves",
      groundRadius: 0.72,
      contactShadowScale: 1.0
    },

    // --- SINKRONISASI TULANG & AUDIO ROAR ---
    roarSync: {
      bones: {
        jaw: ["jt_Jaw_C_09"],
        head: ["jt_Head_C_08"],
        neck: ["jt_Neck1_C_05", "jt_Neck2_C_06", "jt_Neck3_C_07"]
      },
      jawAxis: "z",
      jawDir: 1,
      jawAmp: 0.36,
      headAmp: 0.14,
      neckAmp: 0.08,
      shakeAmp: 0.014,
      clipLoopDuringAudio: false
    },

    // --- SKALA NYATA & TIMELINE MESOZOIKUM ---
    realScale: {
      heightMeters: 4.0,
      lengthMeters: 12.0,
      label: "Tinggi 4,0 m | Panjang 12 m",
      eraPeriod: "cretaceous",
      myaStart: 68,
      myaEnd: 66
    },

    // --- SIMULASI BERTARUNG ---
    combat: {
      role: "Predator Puncak Darat",
      weapon: "Rahang penghancur tulang (57.000 N)",
      biteForce: "±57.000 Newton",
      scenarioType: "predator_duel",
      defaultOpponent: "spinosaurus",
      actionLabel: "Menerjang & Menggigit",
      summary: "T-Rex mengaum untuk mengintimidasi lalu menerjang dengan rahang masifnya untuk mengunci mangsa.",
      scientificNote: "Catatan Ilmiah: T-Rex dan Spinosaurus tidak pernah bertemu di dunia nyata; T-Rex hidup di Amerika Utara 68–66 juta tahun lalu, sedangkan Spinosaurus di Afrika Utara ~95 juta tahun lalu."
    },

    // --- ANATOMI INTERAKTIF ---
    anatomy: [
      {
        id: "trex-jaw",
        label: "Rahang & Gigi",
        boneHints: ["jt_Jaw_C_09", "jt_Head_C_08"],
        fallbackOffset: [0, 0.75, 0.45],
        title: "Rahang Penghancur Tulang",
        detail: "Kekuatan gigitannya mencapai 35.000–57.000 Newton (terkuat di antara hewan darat), dilengkapi gigi bergerigi sepanjang hingga 30 cm termasuk akarnya."
      },
      {
        id: "trex-arms",
        label: "Lengan 2 Jari",
        boneHints: ["jt_HandClawInner_L_020", "jt_Wrist_L_018", "jt_Elbow_L_017"],
        fallbackOffset: [0.16, 0.52, 0.22],
        title: "Lengan Kecil Berotot Kuat",
        detail: "Meski tampak mungil dengan hanya dua jari fungsional, otot bisepnya cukup kuat untuk menahan mangsa jarak dekat."
      },
      {
        id: "trex-tail",
        label: "Ekor Penyeimbang",
        boneHints: ["jt_Tail3_C_034", "jt_Tail2_C_033", "jt_Tail1_C_032"],
        fallbackOffset: [0, 0.48, -0.45],
        title: "Ekor Berat Penyeimbang",
        detail: "Ekor panjang dan berotot berfungsi sebagai penyeimbang alami bagi kepala raksasanya saat berlari atau berbelok cepat."
      }
    ],

    // --- KUIS OBSERVASI 3D ---
    quiz: [
      {
        question: "Amati lengan depan T-Rex pada model 3D. Berapa jumlah jari fungsional di setiap tangannya?",
        options: ["2 jari", "3 jari", "5 jari"],
        correctIndex: 0,
        explanation: "T-Rex memiliki lengan depan pendek dengan hanya 2 jari fungsional bercakar tajam."
      },
      {
        question: "Mengapa kepala T-Rex yang besar tidak membuatnya jatuh terjungkal ke depan?",
        options: ["Karena lehernya sangat panjang", "Karena diseimbangkan oleh ekor berat di belakang", "Karena sayap kecil di punggungnya"],
        correctIndex: 1,
        explanation: "Ekor T-Rex yang panjang dan berotot bertindak sebagai penyeimbang beban kepala raksasanya."
      }
    ],

    // --- SUARA AUDIO ---
    sound: {
      url: "assets/Sound/T-Rex Roar.mp3",
      synthType: "trex"
    },

    // --- SEJARAH SINGKAT ---
    history: `Tyrannosaurus Rex (T-Rex) adalah salah satu dinosaurus predator karnivora darat terbesar dan paling mematikan yang pernah menjelajahi bumi pada akhir periode Kapur. Fosil-fosilnya sebagian besar ditemukan di formasi batuan Amerika Utara bagian barat.

Memiliki tengkorak kokoh berukuran hingga 1,5 meter dengan rahang berdaya gigit mencapai 35.000 hingga 57.000 Newton—cukup kuat untuk meremukkan tulang mangsanya seketika. Meskipun memiliki lengan depan yang sangat kecil dengan hanya dua jari fungsional, lengan tersebut berotot kuat.`,

    funFacts: [
      "Gigi T-Rex terbesar mencapai panjang 30 cm termasuk akarnya.",
      "Memiliki indera penciuman tajam yang mirip dengan burung pemakan bangkai modern.",
      "Kecepatan larinya diperkirakan antara 20–27 km/jam."
    ]
  },

  {
    id: "spinosaurus",
    name: "Spinosaurus",
    scientificName: "Spinosaurus aegyptiacus",
    subtitle: "Kadal Berduri Raksasa",
    era: "Kapur (112–93 Juta Tahun Lalu)",
    zaman: "Mesozoikum (Era Dinosaurus)",
    appeared: "±112 Juta Tahun Lalu",
    extinction: "Menghilang sekitar 93 juta tahun lalu, jauh sebelum asteroid K-Pg. Diduga akibat naiknya permukaan laut dan perubahan iklim yang merusak habitat rawa serta sungai purbanya, sehingga ikan raksasa yang menjadi mangsa utamanya ikut berkurang.",
    diet: "Karnivora / Piscivora (Pemakan Ikan)",
    size: "Panjang 14–18 m | Tinggi 5 m",
    weight: "7 - 12 Ton",

    // --- MARKER QR PATTERN ---
    marker: {
      type: "pattern",
      preset: null,
      barcodeValue: null,
      patternUrl: "assets/qr/pattern-Spinosaurus%20qr-code.patt",
      imagePreview: "assets/qr/pattern-Spinosaurus%20qr-code.png",
      description: "Pindai QR Marker Spinosaurus"
    },

    // --- 3D OBJECT & ANIMASI ---
    model: {
      url: "assets/Spinosaur/spinosaur_the_isle_lecasi.glb",
      scale: "0.55 0.55 0.55",
      position: "0 0.45 0.35",
      rotation: "0 -20 0",
      idleAnimation: "SK_Spinosaurus.ao|AS_Spino_WalkF",
      roarAnimation: "SK_Spinosaurus.ao|AS_Spino_Emote_Broadcast"
    },

    // --- HABITAT 3D & PARTIKEL ---
    habitat: {
      enabled: true,
      type: "swamp_river",
      label: "Rawa & Tepian Sungai Purba",
      groundColor: "#463d30",
      waterColor: "#1d5d66",
      accentColor: "#386b47",
      particleType: "water",
      groundRadius: 0.78,
      contactShadowScale: 1.05
    },

    // --- SINKRONISASI TULANG & AUDIO ROAR ---
    roarSync: {
      bones: {
        jaw: ["DinoJaw_09_15"],
        head: ["DinoHead_08_14"],
        neck: ["DinoSpine05_06_12", "DinoSpine04_05_11"]
      },
      jawAxis: "x",
      jawDir: 1,
      jawAmp: 0.34,
      headAmp: 0.12,
      neckAmp: 0.08,
      shakeAmp: 0.012,
      clipLoopDuringAudio: false
    },

    // --- SKALA NYATA & TIMELINE MESOZOIKUM ---
    realScale: {
      heightMeters: 5.0,
      lengthMeters: 15.0,
      label: "Tinggi 5,0 m | Panjang 15 m",
      eraPeriod: "cretaceous",
      myaStart: 112,
      myaEnd: 93
    },

    // --- SIMULASI BERTARUNG ---
    combat: {
      role: "Predator Semi-Akuatik",
      weapon: "Moncong panjang & cakar depan besar",
      biteForce: "±18.000 Newton (cengkeram cepat)",
      scenarioType: "swamp_ambush",
      defaultOpponent: "trex",
      actionLabel: "Menerkam dari Rawa",
      summary: "Spinosaurus memanfaatkan jangkauan lengan bercakar panjang dan moncongnya untuk menyerang cepat dari perairan dangkal.",
      scientificNote: "Catatan Ilmiah: Di dunia nyata, Spinosaurus berburu ikan purba raksasa di sungai Afrika Utara pada periode Kapur Tengah, sekitar 25 juta tahun sebelum T-Rex muncul."
    },

    // --- ANATOMI INTERAKTIF ---
    anatomy: [
      {
        id: "spino-sail",
        label: "Layar Punggung",
        boneHints: ["DinoSpine03_04_10", "DinoSpine02_03_9"],
        fallbackOffset: [0, 0.85, 0],
        title: "Layar Punggung Raksasa (1,65 m)",
        detail: "Tulang duri saraf memanjang membentuk layar yang diduga berfungsi untuk menarik pasangan, intimidasi, atau stabilisasi saat berenang."
      },
      {
        id: "spino-snout",
        label: "Moncong Buaya",
        boneHints: ["DinoJaw_09_15", "DinoHead_08_14"],
        fallbackOffset: [0, 0.65, 0.52],
        title: "Moncong Silinder Pemakan Ikan",
        detail: "Gigi kerucut lurus dan sensor tekanan di ujung moncong sangat efektif mendeteksi serta mencengkeram ikan licin di air keruh."
      },
      {
        id: "spino-tail",
        label: "Ekor Dayung",
        boneHints: ["DinoTail04_033_46", "DinoTail03_032_45", "DinoTail02_031_44"],
        fallbackOffset: [0, 0.45, -0.5],
        title: "Ekor Dayung Pipih",
        detail: "Struktur ekornya pipih vertikal menyerupai sirip, membuktikan Spinosaurus mampu berenang aktif mengejar mangsa."
      }
    ],

    // --- KUIS OBSERVASI 3D ---
    quiz: [
      {
        question: "Apa fungsi utama bentuk ekor Spinosaurus yang pipih seperti dayung?",
        options: ["Menyimpan cadangan air di gurun", "Membantu berenang aktif di sungai & rawa", "Menggali sarang bawah tanah"],
        correctIndex: 1,
        explanation: "Fosil ekor Spinosaurus menunjukkan bentuk pipih vertikal yang berfungsi sebagai pendorong di air."
      },
      {
        question: "Bentuk moncong Spinosaurus paling mirip dengan hewan modern apa?",
        options: ["Buaya pemakan ikan (Gharial)", "Elang botak", "Badak putih"],
        correctIndex: 0,
        explanation: "Moncong panjang silinder dengan gigi kerucut mirip buaya sangat cocok untuk menangkap ikan."
      }
    ],

    // --- SUARA AUDIO ---
    sound: {
      url: "assets/Sound/Spinosaurs roar.mp3",
      synthType: "spino"
    },

    // --- SEJARAH SINGKAT ---
    history: `Spinosaurus adalah dinosaurus theropoda semi-akuatik yang memegang rekor sebagai predator terpanjang dalam sejarah bumi, melampaui ukuran Tyrannosaurus dan Giganotosaurus. Hidup di daerah rawa dan sungai purba di wilayah yang kini menjadi Afrika Utara.

Ciri paling mencolok adalah sirip/layar tulang punggung raksasa yang tingginya mencapai 1,65 meter. Moncongnya yang panjang dan silinder mirip buaya dipersenjatai gigi kerucut lurus yang sangat efektif untuk mencengkeram ikan purba raksasa seperti Onchopristis.`,

    funFacts: [
      "Merupakan dinosaurus pemangsa pertama yang terbukti mampu berenang secara aktif.",
      "Ekornya berbentuk dayung pipih yang berfungsi sebagai pendorong kuat di dalam air.",
      "Fosil aslinya di Munich hancur saat Perang Dunia II pada tahun 1944."
    ]
  },

  {
    id: "velociraptor",
    name: "Velociraptor",
    scientificName: "Velociraptor mongoliensis",
    subtitle: "Pencuri yang Cepat & Gesit",
    era: "Kapur Akhir (75–71 Juta Tahun Lalu)",
    zaman: "Mesozoikum (Era Dinosaurus)",
    appeared: "±75 Juta Tahun Lalu",
    extinction: "Punah 66 juta tahun lalu bersama dinosaurus non-burung lainnya dalam peristiwa kepunahan massal K-Pg akibat tumbukan asteroid Chicxulub dan dampak lingkungan global yang menyusul.",
    diet: "Karnivora",
    size: "Panjang 2 m | Tinggi 0.5 m",
    weight: "15 - 20 Kg",

    // --- MARKER QR PATTERN ---
    marker: {
      type: "pattern",
      preset: null,
      barcodeValue: null,
      patternUrl: "assets/qr/pattern-velociraptor%20qr-code.patt",
      imagePreview: "assets/qr/pattern-velociraptor%20qr-code.png",
      description: "Pindai QR Marker Velociraptor"
    },

    // --- 3D OBJECT & ANIMASI ---
    model: {
      url: "assets/Velociraptor/velociraptor_the_isle_lecasi.glb",
      scale: "0.35 0.35 0.35",
      position: "0 0.35 0.21",
      rotation: "0 -25 0",
      // Proporsi otomatis membuat Velociraptor tampil terlalu besar di HP.
      fitScale: 0.7,
      idleAnimation: "SK_Velociraptor.ao|AS_Velo_Crouch_Idle",
      roarAnimation: "SK_Velociraptor.ao|AS_Velo_Emote_Danger"
    },

    // --- HABITAT 3D & PARTIKEL ---
    habitat: {
      enabled: true,
      type: "gobi_desert",
      label: "Gurun Gobi Purba",
      groundColor: "#c58e4f",
      accentColor: "#9c6032",
      particleType: "sand",
      groundRadius: 0.68,
      contactShadowScale: 0.85
    },

    // --- SINKRONISASI TULANG & AUDIO ROAR ---
    roarSync: {
      bones: {
        jaw: ["DinoJaw_016_23"],
        head: ["DinoHead_015_22"],
        neck: ["DinoSpine05_013_20", "DinoSpine04_012_19"]
      },
      jawAxis: "x",
      jawDir: 1,
      jawAmp: 0.38,
      headAmp: 0.18,
      neckAmp: 0.1,
      shakeAmp: 0.01,
      clipLoopDuringAudio: true
    },

    // --- SKALA NYATA & TIMELINE MESOZOIKUM ---
    realScale: {
      heightMeters: 0.55,
      lengthMeters: 2.0,
      label: "Tinggi 0,55 m | Panjang 2,0 m",
      eraPeriod: "cretaceous",
      myaStart: 75,
      myaEnd: 71
    },

    // --- SIMULASI BERTARUNG ---
    combat: {
      role: "Pemburu Gesit & Cerdas",
      weapon: "Cakar sabit (sickle claw) 6,5 cm",
      biteForce: "±800 Newton (mengunci leher mangsa)",
      scenarioType: "raptor_pounce",
      defaultOpponent: "trex",
      actionLabel: "Mengitari & Melompat (Sickle Claw)",
      summary: "Velociraptor mengitari lawan dengan kelincahan tinggi lalu melompat menerjang menggunakan cakar sabit di kaki belakangnya.",
      scientificNote: "Fakta Fosil 'Fighting Dinosaurs': Fosil ikonik dari Gurun Gobi menunjukkan Velociraptor terkunci dalam pertarungan hidup-mati melawan Protoceratops saat badai pasir mengubur keduanya."
    },

    // --- ANATOMI INTERAKTIF ---
    anatomy: [
      {
        id: "raptor-claw",
        label: "Cakar Sabit",
        boneHints: ["DinoLeftToe2-02_046_61", "DinoLeftToe2-01_045_60", "DinoLeftFoot_041_55"],
        fallbackOffset: [0.1, 0.12, 0.08],
        title: "Cakar Sabit Melengkung (6,5 cm)",
        detail: "Cakar besar di jari kedua kaki belakang terangkat saat berjalan agar tetap tajam, lalu ditebas untuk menusuk dan mengunci mangsa."
      },
      {
        id: "raptor-feathers",
        label: "Bulu Lengan",
        boneHints: ["DinoLeftForearm_019_27", "DinoLeftHand_020_28", "DinoLeftBicep_018_26"],
        fallbackOffset: [0.18, 0.42, 0.12],
        title: "Bulu Seperti Burung Pemangsa",
        detail: "Ditemukan tonjolan pangkal bulu (quill knobs) pada tulang lengannya, membuktikan Velociraptor berbulu untuk menjaga keseimbangan & suhu tubuh."
      },
      {
        id: "raptor-head",
        label: "Moncong Ramping",
        boneHints: ["DinoHead_015_22", "DinoJaw_016_23"],
        fallbackOffset: [0, 0.56, 0.34],
        title: "Otak Besar & Penglihatan Tajam",
        detail: "Rasio otak-ke-tubuh yang tinggi membuat Velociraptor mampu menyergap dengan koordinasi presisi."
      }
    ],

    // --- KUIS OBSERVASI 3D ---
    quiz: [
      {
        question: "Jika dibandingkan dengan manusia dewasa (1,7 m), seberapa tinggi Velociraptor asli?",
        options: ["Lebih tinggi dari manusia (2,5 m)", "Sekitar lutut/pinggang manusia (~0,5 m)", "Setinggi jerapah (5 m)"],
        correctIndex: 1,
        explanation: "Tidak seperti di film fiksi, Velociraptor asli hanya setinggi ~0,5 m (seukuran kalkun besar)."
      },
      {
        question: "Di bagian tubuh manakah senjata 'cakar sabit' (sickle claw) Velociraptor berada?",
        options: ["Di ujung ekornya", "Di jari kedua kaki belakangnya", "Di atas kepalanya"],
        correctIndex: 1,
        explanation: "Velociraptor memiliki cakar melengkung sepanjang ~6,5 cm di jari kedua masing-masing kaki belakang."
      }
    ],

    // --- SUARA AUDIO ---
    sound: {
      url: "assets/Sound/Velociraptor call.mp3",
      synthType: "raptor"
    },

    // --- SEJARAH SINGKAT ---
    history: `Velociraptor adalah dromaeosaurid berukuran kecil namun sangat cerdas, lincah, dan berbahaya yang hidup di Gurun Gobi (Mongolia dan Tiongkok). Meskipun di film fiksi sering digambarkan seukuran manusia dengan kulit bersisik, bukti fosil modern membuktikan bahwa Velociraptor sejati berbulu lebat seperti burung pemangsa.

Senjata mematikan utamanya adalah cakar melengkung besar (sickle claw) sepanjang 6,5 cm pada jari kedua setiap kaki belakangnya, yang digunakan untuk menusuk dan mengunci mangsa saat melompat menyergap.`,

    funFacts: [
      "Di dunia nyata, Velociraptor hanya seukuran anjing kalkun besar atau serigala kecil.",
      "Memiliki pergelangan tangan fleksibel yang memungkinkannya melipat tangan ke samping seperti sayap unggas.",
      "Ditemukan fosil terkenal 'Fighting Dinosaurs' yang terkunci dalam pertarungan mati melawan Protoceratops."
    ]
  },

  {
    id: "brachiosaurus",
    name: "Brachiosaurus",
    scientificName: "Brachiosaurus altithorax",
    subtitle: "Kadal Lengan Raksasa",
    era: "Jura Akhir (154–150 Juta Tahun Lalu)",
    zaman: "Mesozoikum (Era Dinosaurus)",
    appeared: "±154 Juta Tahun Lalu",
    extinction: "Punah sekitar akhir Jura (145 juta tahun lalu) ketika iklim mengering dan hutan conifer yang menjadi sumber makanannya menyusut. Garis keturunannya tidak melewati batas Jura–Kapur, meski sauropoda lain bertahan hingga akhir Kapur.",
    diet: "Herbivora",
    size: "Panjang 21 m | Tinggi 12 m",
    weight: "35 - 58 Ton",

    // --- MARKER QR PATTERN ---
    marker: {
      type: "pattern",
      preset: null,
      barcodeValue: null,
      patternUrl: "assets/qr/pattern-brachi%20qr-code.patt",
      imagePreview: "assets/qr/pattern-brachi%20qr-code.png",
      description: "Pindai QR Marker Brachiosaurus"
    },

    // --- 3D OBJECT & ANIMASI ---
    model: {
      url: "assets/Brachiosaur/brachiosaurus_ar_card.glb",
      scale: "0.12 0.12 0.12",
      position: "-0.27 0.35 -0.033",
      rotation: "0 0 0",
      idleAnimation: "Bip001|Take 001|BaseLayer",
      roarAnimation: "Bip001|Take 001|BaseLayer"
    },

    // --- HABITAT 3D & PARTIKEL ---
    habitat: {
      enabled: true,
      type: "jurassic_conifer",
      label: "Hutan Conifer Jura Akhir",
      groundColor: "#3e5b34",
      accentColor: "#2d4a26",
      particleType: "leaves",
      groundRadius: 0.84,
      contactShadowScale: 1.15
    },

    // --- SINKRONISASI TULANG & AUDIO ROAR ---
    roarSync: {
      bones: {
        jaw: [],
        head: ["Bip001 Head_7_8", "Bip001 Head"],
        neck: ["Bip001 Neck_5_6", "Bip001 Neck1_6_7", "Bip001 Neck2", "Bip001 Neck"],
        extra: ["Bone001_6_7", "Bone018", "Bone019", "Bone020", "Bone021", "Bone022", "Bone023"]
      },
      jawAxis: "x",
      jawDir: 1,
      jawAmp: 0.22,
      headAmp: 0.24,
      neckAmp: 0.16,
      shakeAmp: 0.014,
      clipLoopDuringAudio: true,
      proceduralRaise: true
    },

    // --- SKALA NYATA & TIMELINE MESOZOIKUM ---
    realScale: {
      heightMeters: 12.0,
      lengthMeters: 21.0,
      label: "Tinggi 12,0 m | Panjang 21 m",
      eraPeriod: "jurassic",
      myaStart: 154,
      myaEnd: 150
    },

    // --- SIMULASI BERTARUNG ---
    combat: {
      role: "Herbivora Raksasa (Mode Bertahan)",
      weapon: "Hentakan kaki masif & kibasan ekor raksasa",
      biteForce: "Gigi pasak pemetik daun (non-tempur)",
      scenarioType: "herbivore_defense",
      defaultOpponent: "trex",
      actionLabel: "Bertahan & Menghentak Tanah",
      summary: "Sebagai herbivora raksasa, Brachiosaurus bertahan dengan mengangkat tubuh bagian depan, menghentakkan kaki raksasa, dan mengayunkan leher serta ekornya untuk memukul mundur predator.",
      scientificNote: "Catatan Ilmiah: Brachiosaurus hidup di periode Jura Akhir (~154–150 juta tahun lalu), sehingga tidak pernah berhadapan dengan predator Kapur seperti T-Rex; di eranya ancaman utamanya adalah Allosaurus."
    },

    // --- ANATOMI INTERAKTIF ---
    anatomy: [
      {
        id: "brachio-neck",
        label: "Kepala & Leher Panjang",
        boneHints: ["Bip001 Head_7_8", "Bip001 Neck9_8_9", "Bip001 Neck8_9_10"],
        fallbackOffset: [0, 1.05, 0.35],
        title: "Kepala Tinggi & Leher Pemakan Pucuk Conifer",
        detail: "Lubang hidungnya berada di puncak kepala di atas mata, dan lehernya yang panjang memungkinkan Brachiosaurus menjangkau pucuk pohon conifer setinggi 9–12 meter."
      },
      {
        id: "brachio-forelegs",
        label: "Kaki Depan Panjang",
        boneHints: ["Bip001 L Forearm_21_22", "Bip001 L Hand_20_21", "Bip001 R Hand_27_28"],
        fallbackOffset: [0.16, 0.42, 0.18],
        title: "Asal Nama 'Kadal Lengan'",
        detail: "Berbeda dari sauropoda lain, kaki depan Brachiosaurus lebih panjang dari kaki belakangnya sehingga postur punggungnya miring ke atas seperti jerapah."
      },
      {
        id: "brachio-tail",
        label: "Ekor Penyeimbang",
        boneHints: ["Bip001 Tail2_56_57", "Bip001 Tail1_57_58", "Bip001 Tail_58_59"],
        fallbackOffset: [0, 0.35, -0.45],
        title: "Ekor Berat Pertahanan",
        detail: "Selain menjaga keseimbangan tubuh hingga 58 ton, kibasan ekornya yang besar mampu menghalau predator Jura."
      }
    ],

    // --- KUIS OBSERVASI 3D ---
    quiz: [
      {
        question: "Mengapa Brachiosaurus mendapat nama yang berarti 'Kadal Lengan'?",
        options: ["Karena memiliki cakar lengan yang tajam", "Karena kaki depannya lebih panjang daripada kaki belakangnya", "Karena bisa memanjat pohon dengan tangannya"],
        correctIndex: 1,
        explanation: "Postur Brachiosaurus miring ke atas karena kaki depannya lebih panjang dari kaki belakangnya."
      },
      {
        question: "Pada periode apakah Brachiosaurus hidup?",
        options: ["Jura Akhir (~154–150 juta tahun lalu)", "Kapur Akhir (~68–66 juta tahun lalu)", "Trias Awal"],
        correctIndex: 0,
        explanation: "Brachiosaurus hidup pada periode Jura Akhir, jauh lebih tua daripada T-Rex dan Velociraptor."
      }
    ],

    // --- SUARA AUDIO ---
    sound: {
      url: "assets/Sound/Brachiosaurs roar.mp3",
      synthType: "brachio"
    },

    // --- SEJARAH SINGKAT ---
    history: `Brachiosaurus adalah sauropoda raksasa yang menjadi ikon dinosaurus berleher panjang. Namanya yang berarti 'kadal lengan' diberikan karena tidak seperti kebanyakan dinosaurus sauropoda lainnya, kaki depan Brachiosaurus jauh lebih panjang daripada kaki belakangnya.

Struktur tubuh tersebut memberikan postur miring ke atas menyerupai jerapah modern, memungkinkan Brachiosaurus meraih pucuk-pucuk pohon runjung (conifer) purba setinggi 9 hingga 12 meter dari permukaan tanah tanpa perlu mengangkat tubuhnya.`,

    funFacts: [
      "Jantungnya diperkirakan berbobot ratusan kilogram untuk memompa darah hingga ke ujung kepalanya.",
      "Diperkirakan mengonsumsi hingga 400 kg dedaunan segar setiap harinya.",
      "Lubang hidungnya berada di puncak kepala di atas matanya."
    ]
  },

  {
    id: "pterodactyl",
    name: "Pterodactyl",
    scientificName: "Pterodactylus antiquus",
    subtitle: "Reptil Terbang Purba",
    era: "Jura Akhir (150–148 Juta Tahun Lalu)",
    zaman: "Mesozoikum (Era Dinosaurus)",
    appeared: "±150 Juta Tahun Lalu",
    extinction: "Punah sekitar 145 juta tahun lalu pada peralihan Jura–Kapur. Penyebabnya diduga perubahan lingkungan serta persaingan dengan jenis pterosaurus baru dan burung purba yang mulai muncul.",
    diet: "Karnivora / Piscivora",
    size: "Bentang Sayap 1.5 - 2.5 m",
    weight: "2 - 5 Kg",

    // --- MARKER QR PATTERN ---
    marker: {
      type: "pattern",
      preset: null,
      barcodeValue: null,
      patternUrl: "assets/qr/pattern-ptero%20qr-code.patt",
      imagePreview: "assets/qr/pattern-ptero%20qr-code.png",
      description: "Pindai QR Marker Pterodactyl"
    },

    // --- 3D OBJECT & ANIMASI ---
    model: {
      url: "assets/Pterodactyl/pterodactyl_reuploaded_and_retextured.glb",
      scale: "0.5 0.5 0.5",
      position: "-0.005 0.7 -0.01",
      rotation: "0 0 0",
      idleAnimation: "loopIdle",
      roarAnimation: "loopFightIdle"
    },

    // --- HABITAT 3D & PARTIKEL (TIDAK ADA ALAS TANAH UNTUK DINOSAURUS TERBANG) ---
    habitat: {
      enabled: false,
      type: "aerial",
      label: "Langit & Tebing Pesisir Jura",
      particleType: "wind",
      contactShadowScale: 0
    },

    // --- SINKRONISASI TULANG & AUDIO ROAR ---
    roarSync: {
      bones: {
        jaw: ["ptero_Head_JawSHJnt_034"],
        head: ["ptero_Head_TopSHJnt_035"],
        neck: ["ptero_Neck_01SHJnt_030", "ptero_Neck_TopSHJnt_031"]
      },
      jawAxis: "x",
      jawDir: 1,
      jawAmp: 0.35,
      headAmp: 0.16,
      neckAmp: 0.1,
      shakeAmp: 0.008,
      clipLoopDuringAudio: true
    },

    // --- SKALA NYATA & TIMELINE MESOZOIKUM ---
    realScale: {
      heightMeters: 1.0,
      wingspanMeters: 2.0,
      lengthMeters: 1.2,
      label: "Bentang Sayap 2,0 m",
      eraPeriod: "jurassic",
      myaStart: 150,
      myaEnd: 148
    },

    // --- SIMULASI BERTARUNG ---
    combat: {
      role: "Pemburu Udara (Pterosaurus)",
      weapon: "Serangan menukik (dive attack) & paruh bergigi",
      biteForce: "Paruh cepat penyambar ikan",
      scenarioType: "aerial_dive",
      defaultOpponent: "velociraptor",
      actionLabel: "Terbang Melingkar & Menukik",
      summary: "Pterodactyl mengudara mengitari target lalu menukik tajam dari atas sebelum kembali membubung tinggi.",
      scientificNote: "Fakta Ilmiah: Pterodactylus adalah pterosaurus (reptil terbang), bukan dinosaurus sejati, dan memiliki tulang berongga sangat ringan (bobot hanya 2–5 kg)."
    },

    // --- ANATOMI INTERAKTIF ---
    anatomy: [
      {
        id: "ptero-wing",
        label: "Sayap Membran",
        boneHints: ["ptero_l_Wing_Elbow2SHJnt_017", "ptero_l_Wing_WristSHJnt_018", "ptero_r_Wing_Elbow2SHJnt_025"],
        fallbackOffset: [0.42, 0.65, 0],
        title: "Sayap Membran Jari Keempat",
        detail: "Sayapnya bukan berbulu seperti burung, melainkan membran kulit dan otot elastis yang ditopang jari keempat yang memanjang ekstrem."
      },
      {
        id: "ptero-beak",
        label: "Paruh 90 Gigi",
        boneHints: ["ptero_Head_JawSHJnt_034", "ptero_Head_TopSHJnt_035"],
        fallbackOffset: [0, 0.78, 0.35],
        title: "Paruh Ramping Bergigi Kerucut",
        detail: "Dilengkapi sekitar 90 gigi kerucut kecil untuk menyambar ikan dan hewan air kecil dari permukaan laguna Jura."
      },
      {
        id: "ptero-fact",
        label: "Status Pterosaurus",
        boneHints: ["ptero_Spine_02SHJnt_012", "ptero_Spine_TopSHJnt_013"],
        fallbackOffset: [0, 0.66, -0.05],
        title: "Bukan Dinosaurus Sejati!",
        detail: "Secara klasifikasi ilmiah, Pterodactylus termasuk ordo Pterosauria—reptil terbang kerabat dekat dinosaurus dengan tulang berongga ringan."
      }
    ],

    // --- KUIS OBSERVASI 3D ---
    quiz: [
      {
        question: "Apakah Pterodactylus termasuk kelompok dinosaurus sejati?",
        options: ["Ya, dinosaurus karnivora", "Bukan, melainkan Pterosaurus (reptil terbang kerabat dinosaurus)", "Ya, nenek moyang langsung T-Rex"],
        correctIndex: 1,
        explanation: "Pterodactylus adalah pterosaurus (reptil terbang), kerabat dekat namun terpisah dari klad dinosaurus sejati."
      },
      {
        question: "Terbuat dari apakah sayap Pterodactyl?",
        options: ["Bulu panjang seperti elang", "Membran kulit & otot elastis yang ditopang jari keempat", "Sisik keras"],
        correctIndex: 1,
        explanation: "Sayap pterosaurus berupa membran kulit elastis (patagium) yang membentang dari jari keempat tangannya."
      }
    ],

    // --- SUARA AUDIO ---
    sound: {
      url: "assets/Sound/Pterodactyl_Sound.mp3",
      synthType: "raptor"
    },

    // --- SEJARAH SINGKAT ---
    history: `Pterodactylus adalah genus pterosaurus reptil terbang pertama yang fosilnya berhasil diidentifikasi dalam sejarah paleontologi. Hidup pada periode Jura Akhir di wilayah yang sekarang menjadi Bavaria, Jerman.

Memiliki sayap membran elastis yang terbentuk dari kulit dan otot yang membentang dari jari keempat tangannya yang memanjang hingga ke kaki belakangnya. Paruhnya yang panjang dan ramping dipersenjatai dengan sekitar 90 gigi kerucut kecil untuk menyambar ikan kecil di permukaan perairan.`,

    funFacts: [
      "Meskipun sering disebut dinosaurus terbang, secara ilmiah pterosaurus adalah reptil terbang kerabat dekat dinosaurus.",
      "Fosil pertamanya ditemukan pada tahun 1784 oleh ilmuwan Italia Cosimo Alessandro Collini.",
      "Memiliki tulang berongga yang sangat ringan untuk membantunya melayang di udara."
    ]
  }
];
