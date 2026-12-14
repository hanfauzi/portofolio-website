// Indonesian text for the project cards on the home page, keyed by project name. Facts and links stay in ../data.ts.

export const projectsIdCopy: Record<string, { tagline: string; summary: string; linkLabels?: Record<string, string> }> = {
  "HNF Office": {
    tagline: "Kantor virtual untuk agen AI saya",
    summary:
      "Kantor isometrik di browser tempat agen AI saya bekerja secara real time. Setiap agen adalah karakter yang berjalan ke mejanya, bereaksi pada kejadian nyata, dan menjawab chat, dan setiap aksi yang berisiko tetap menunggu persetujuan saya.",
  },
  Arunika: {
    tagline: "Asisten keuangan AI di Telegram",
    summary:
      "Bot Telegram yang saya pakai setiap hari untuk mencatat pengeluaran dan anggaran langsung ke Google Sheets. AI-nya hanya boleh membuat draf; setiap penulisan ditandatangani dan diperiksa ulang oleh worker terpisah sebelum menyentuh sheet.",
  },
  CoffeBar: {
    tagline: "Sistem manajemen coffee shop",
    summary:
      "POS yang menghitung biaya stok secara FIFO (masuk pertama, keluar pertama), sehingga laba dihitung dari batch bahan yang benar-benar terpakai. Ada juga advisor Gemini yang memperkirakan kebutuhan restok untuk 30 hari ke depan.",
  },
  "Laundry Web App": {
    tagline: "Final project bootcamp",
    summary:
      "Pemesanan laundry antar-jemput dengan pembayaran Midtrans dan pelacakan pesanan. Saya merancang skema PostgreSQL dan REST API di baliknya.",
    linkLabels: { "Live site": "Situs live" },
  },
  Tickly: {
    tagline: "Platform tiket event, mini project bootcamp",
    summary:
      "Tiket event dengan peran organizer dan peserta yang terpisah, pembayaran, notifikasi email, dan dashboard penjualan untuk organizer.",
    linkLabels: { "App code": "Kode aplikasi", "API code": "Kode API" },
  },
};
