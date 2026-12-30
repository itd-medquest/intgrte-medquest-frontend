export type Step = readonly [
  selector: string,
  title: string,
  description: string,
  example?: string,
];
const summary: Step = [
  '[aria-label="Ringkasan Payment Voucher"]',
  'Ringkasan status',
  'Pilih kartu untuk menyaring daftar berdasarkan status. Pilih lagi untuk melepas filter.',
];
const filters: Step[] = [
  [
    '#pv-search',
    'Cari dokumen',
    'Ketik sebagian nomor PV, invoice, nama vendor atau PIC.',
    'PT ABC',
  ],
  [
    '#pv-filter-company',
    'Batasi ke satu perusahaan',
    'Pilih PT yang ingin dilihat. Gunakan Semua perusahaan untuk melihat seluruh PT yang dapat Anda akses.',
    'PT ABC',
  ],
  [
    '#pv-period-filter',
    'Atur periode',
    'Pilih rentang tanggal sesuai periode yang tertera pada filter.',
    '1–31 Desember 2026',
  ],
  [
    '#pv-filter-status',
    'Saring berdasarkan status',
    'Pilih status yang ingin ditampilkan. Pilih Semua status untuk menghapus filter ini.',
    'Semua status',
  ],
  [
    '[data-pv-open], [aria-label="Riwayat persetujuan"] button',
    'Buka dokumen',
    'Buka rincian untuk melihat isi dokumen, lampiran yang tersedia dan riwayat persetujuannya.',
  ],
  [
    '#pv-document-list [data-pv-empty]',
    'Daftar kosong',
    'Coba hapus kata pencarian atau perluas periode.',
  ],
];
const sign: Step = [
  '[data-pv-sign]',
  'Pilih tanda tangan',
  'Pilih QR approval, unggah gambar tanda tangan, atau gambar langsung di area yang tersedia.',
  'QR approval',
];
const submit: Step = [
  'button[type=submit]',
  'Ajukan dokumen',
  'Periksa nominal dan penerima sebelum menandatangani. Setelah diajukan, dokumen masuk ke tahap persetujuan berikutnya.',
];
const company: Step = [
  '#pv-company',
  'Pilih perusahaan',
  'Pilih perusahaan yang akan membayar pengajuan ini.',
  'PT ABC',
];
const department: Step = [
  '#pv-department',
  'Tentukan departemen',
  'Pilih departemen yang mengajukan biaya.',
  'Operasional',
];
const close: Step = [
  'button[aria-label="Tutup"]',
  'Kembali ke dokumen',
  'Tutup jendela ini untuk kembali ke tampilan sebelumnya.',
];
const preview: Step = [
  '[data-pv-preview]',
  'Periksa dokumen',
  'Cocokkan nama penerima, nomor dokumen dan nominal dengan pengajuan. Jika file gagal dimuat, periksa kembali lampirannya.',
];
const documentSteps: Step[] = [
  [
    '[aria-label^="Reference Number"]',
    'Identitas PV',
    'Cocokkan nomor referensi dan perusahaan dengan dokumen yang ingin diperiksa.',
  ],
  [
    '[aria-label="Deskripsi dan amount PV"] tbody tr',
    'Rincian pengajuan',
    'Periksa tujuan pembayaran, nilai tiap baris dan potongan sebelum menyetujui.',
  ],
  [
    '[aria-label="Lima tanda tangan PV"]',
    'Tanda tangan',
    'Periksa siapa yang sudah menandatangani dokumen ini.',
  ],
];
const tracking: Step[] = [
  [
    '[data-pv-tracking]',
    'Tahap persetujuan',
    'Lihat PIC dan status setiap tahap. Jika dikembalikan, baca alasan dan perbaiki pengajuan.',
  ],
  [
    '[aria-label="Riwayat aktivitas"] [data-slot=card-title]',
    'Riwayat aktivitas',
    'Telusuri perubahan dan keputusan sebelumnya di bagian ini.',
  ],
  [
    '[data-pv-return]',
    'Minta perbaikan',
    'Jika ada kesalahan, kembalikan dokumen dan tuliskan bagian yang perlu diperbaiki.',
  ],
  [
    '[data-pv-approve]',
    'Setujui dokumen',
    'Jika sudah benar, buka konfirmasi untuk menandatangani.',
  ],
];
const number: Step = [
  '#purchase-number',
  'Nomor dokumen Accurate',
  'Dalam mode Manual, isi nomor unik sesuai aturan perusahaan. Dalam mode Otomatis, nomor berasal dari Accurate.',
  'PV/ABC/XII/001',
];
export const guides = {
  pvRequests: [
    [
      '[data-pv-create]',
      'Buat pengajuan',
      'Mulai dari invoice dengan OCR atau isi formulir sendiri untuk kuitansi dan dokumen lainnya.',
    ],
    summary,
    ...filters,
    [
      '[aria-label="Hapus draft"]',
      'Hapus draft',
      'Hanya draft milik Anda yang dapat dihapus. Periksa nomor PV sebelum mengonfirmasi penghapusan.',
    ],
    [
      '[aria-label="Cetak PV"]',
      'Cetak PV',
      'Cetak dokumen setelah persetujuan lengkap dan pembayaran selesai.',
    ],
  ],
  pvApprovals: [
    [
      '[aria-label="Sinkronisasi PV ke Accurate"] [data-slot=card-title]',
      'Periksa sinkronisasi',
      'Buka PV yang belum tersinkron untuk melihat penyebabnya dan langkah berikutnya.',
    ],
    summary,
    [
      '[aria-label="Tugas persetujuan"]',
      'Pilih antrean',
      'Menunggu saya berisi tugas Anda. Riwayat saya berisi keputusan yang sudah Anda buat.',
    ],
    ...filters,
  ],
  pvLists: [
    [
      '[data-pv-create]',
      'Susun daftar pembayaran',
      'Kelompokkan PV satu perusahaan yang sudah disetujui dan berhasil disinkronkan ke Accurate.',
    ],
    summary,
    [
      '[aria-label="Daftar pembayaran"]',
      'Lihat PV yang tersedia',
      'Buka PV siap disusun untuk memeriksa calon pembayaran. Kembali ke tab daftar untuk melihat pengajuan yang sudah dikelompokkan.',
    ],
    ...filters,
  ],
  pvPayments: [
    summary,
    ...filters,
    [
      '#pv-document-list [data-slot=card-title]',
      'Selesaikan pembayaran',
      'Setelah transfer berhasil, buka rincian PV List dan pilih Tandai Selesai jika Anda bertugas memproses pembayaran.',
    ],
  ],
  create: [
    company,
    department,
    [
      '[aria-label="Upload invoice vendor dengan OCR"]',
      'Baca invoice otomatis',
      'Tarik file atau klik untuk memilih invoice. Periksa hasil pembacaan sebelum mengajukan.',
      'Invoice-Desember.pdf',
    ],
    [
      '#pv-manual',
      'Isi tanpa OCR',
      'Pilih ini untuk mengetik sendiri rincian PV. Kuitansi atau email dapat ditambahkan sebagai lampiran.',
    ],
  ],
  editor: [
    [
      '#pv-purchase-form',
      'Nomor faktur atau formulir',
      'Isi nomor dokumen pengajuan. Jika referensi kosong, nomor ini juga dipakai sebagai referensi.',
      'KW/2026/001',
    ],
    company,
    department,
    [
      '#pv-currency',
      'Mata uang',
      'Gunakan satu mata uang untuk semua rincian dalam PV ini.',
      'Rp — Rupiah',
    ],
    [
      '[aria-label^="Rincian invoice"] input[id$="-number"]',
      'Referensi sumber',
      'Isi nomor pada invoice atau kuitansi jika berbeda dari nomor formulir.',
      'INV/ABC/012',
    ],
    [
      '[aria-label^="Rincian invoice"] input[id$="-vendor"]',
      'Vendor atau penerima',
      'Periksa nama pada dokumen. Jika kosong, nama mengikuti Paid To.',
      'PT ABC',
    ],
    [
      '[aria-label^="Rincian invoice"] [id$="-date"]',
      'Tanggal dokumen',
      'Pilih tanggal yang tercantum pada dokumen sumber.',
      '28 Oktober 2026',
    ],
    [
      '[aria-label^="Rincian invoice"] [id$="-dueDate"]',
      'Jatuh tempo',
      'Isi batas pembayaran bila tercantum. Saat mengajukan PV, kolom ini boleh kosong.',
      '27 November 2026',
    ],
    [
      '[aria-label^="Bank "], [aria-label^="Cash "]',
      'Cara pembayaran',
      'Pilih Bank untuk transfer atau Cash untuk tunai.',
      'Bank',
    ],
    [
      '[aria-label="Rincian akun PV"] tbody tr',
      'Rincian akun',
      'Jika tersedia, isi kode akun, referensi, serta debit atau kredit sesuai pembukuan.',
      'Akun 6101 · ATK · Debit Rp 150.000',
    ],
    [
      '[id^="pv-description-"]',
      'Tujuan pembayaran',
      'Jelaskan barang atau jasa dan periodenya.',
      'Jasa kebersihan Desember 2026',
    ],
    [
      'input[id^="pv-amount-"]',
      'Nominal',
      'Masukkan nilai baris. Gunakan tanda minus untuk potongan.',
      '150000 atau -3000 untuk potongan',
    ],
    [
      '#pv-recipient-account',
      'Rekening penerima',
      'Pilih rekening dari dokumen atau masukkan detailnya secara manual.',
      'BCA · 0012345678',
    ],
    ['#pv-paidto-name', 'Paid To', 'Isi nama pihak yang menerima pembayaran.', 'PT ABC'],
    ['#pv-paidto-bank', 'Bank penerima', 'Masukkan nama bank tujuan transfer.', 'BCA'],
    [
      '#pv-paidto-accountNumber',
      'Rekening tujuan',
      'Ketik nomor rekening penerima, termasuk angka nol di depan.',
      '0012345678',
    ],
    [
      '[aria-label="Unggah lampiran tambahan"]',
      'Dokumen pendukung',
      'Klik atau tarik file ke sini. Lampiran tambahan tidak menambah nilai PV.',
      'Kuitansi.pdf',
    ],
    sign,
    [
      'label[for=pv-reviewed]',
      'Periksa sebelum mengajukan',
      'Centang setelah memastikan data, nominal dan penerima sudah benar.',
    ],
    [
      '[data-pv-draft]',
      'Simpan untuk nanti',
      'Simpan draft jika Anda masih perlu melengkapi data.',
    ],
    submit,
  ],
  voucher: [
    [
      '[aria-label="Dokumen Payment Voucher"]',
      'Periksa setiap tab',
      'Buka tab dokumen, lampiran atau Module Accurate sesuai kebutuhan. Buka kembali bantuan di tab tersebut untuk langkah khusus.',
    ],
    [
      '[data-pv-edit]',
      'Lanjutkan pengisian',
      'Buka formulir untuk memperbarui data sebelum mengajukannya.',
    ],
    ...documentSteps,
    [
      '#pv-preview-invoice, #pv-source-selected',
      'Pilih invoice',
      'Pilih file sumber yang ingin dibandingkan dengan PV.',
      'Invoice-Desember.pdf',
    ],
    [
      '[aria-label="Lampiran tambahan"] button',
      'Buka lampiran',
      'Pilih nama file untuk memeriksa dokumen pendukung.',
    ],
    preview,
    [
      '#pv-target',
      'Tujuan pencatatan',
      'Pilih modul Accurate sesuai jenis transaksi. Periksa kembali kolom yang muncul setelah berganti modul.',
      'Pencatatan Beban untuk biaya operasional',
    ],
    ['#purchase-vendor', 'Pemasok', 'Cari pemasok yang sesuai dengan invoice.', 'PT ABC'],
    [
      '#pv-bank',
      'Kas atau bank',
      'Pilih rekening sumber pembayaran dari Accurate.',
      'Bank BCA Operasional',
    ],
    [
      '#pv-payable',
      'Hutang beban',
      'Pilih akun kewajiban yang sesuai dengan pembukuan perusahaan.',
      'Hutang Operasional',
    ],
    number,
    [
      '#purchase-date',
      'Tanggal transaksi',
      'Cocokkan tanggal pencatatan dengan dokumen.',
      '28 Oktober 2026',
    ],
    ['#pv-payee', 'Penerima', 'Isi pihak penerima pembayaran.', 'PT ABC'],
    ['#pv-due', 'Jatuh tempo', 'Pilih tanggal batas pembayaran beban.', '27 November 2026'],
    [
      '#purchase-bill',
      'Faktur pemasok',
      'Periksa nomor yang tercetak pada invoice vendor.',
      'INV/ABC/012',
    ],
    [
      '#purchase-term',
      'Syarat pembayaran',
      'Pilih termin sesuai kesepakatan dengan vendor.',
      'net 30',
    ],
    [
      '#purchase-rate',
      'Kurs',
      'Gunakan kurs sesuai mata uang transaksi dan kebijakan perusahaan.',
      '16000 untuk 1 USD',
    ],
    [
      '#purchase-description',
      'Keterangan',
      'Tuliskan tujuan transaksi agar mudah ditelusuri.',
      'Pembelian alat tulis Desember',
    ],
    [
      '[aria-label="Rincian faktur pembelian"]',
      'Rincian faktur',
      'Periksa barang, jasa dan biaya lain. Cocokkan setiap baris dengan data Accurate.',
    ],
    [
      '[aria-label^="Pilih barang untuk"], [aria-label^="Pilih akun untuk"]',
      'Pasangkan rincian',
      'Cari barang atau akun yang sesuai untuk setiap baris.',
      'Biaya transportasi',
    ],
    [
      '[aria-label^="Kuantitas "]',
      'Kuantitas',
      'Masukkan jumlah barang atau jasa pada baris ini.',
      '2',
    ],
    ['[aria-label^="Satuan "]', 'Satuan', 'Pilih satuan yang digunakan pada invoice.', 'Pcs'],
    ['[aria-label^="Harga "]', 'Harga satuan', 'Masukkan harga satu unit sebelum diskon.', '75000'],
    [
      '[aria-label^="Diskon "]',
      'Diskon',
      'Masukkan nominal potongan untuk baris ini. Isi nol jika tidak ada potongan.',
      '5000',
    ],
    ['[aria-label^="Nominal "]', 'Nilai biaya', 'Isi nominal untuk akun yang dipilih.', '150000'],
    ['[data-pv-save]', 'Simpan pemeriksaan', 'Simpan perubahan sebelum mengonfirmasi rincian.'],
    [
      '[data-pv-retry]',
      'Periksa sinkronisasi',
      'Baca pesan sinkronisasi dan periksa transaksi di Accurate sebelum mencoba kembali.',
    ],
    [
      'label[for=pv-checker-reviewed]',
      'Konfirmasi Checked by',
      'Centang setelah data sesuai. Persetujuan Checked by memasukkan transaksi ke antrean Accurate.',
    ],
    ...tracking,
  ],
  list: [
    [
      '[aria-label="Dokumen PV List"] table',
      'Periksa daftar',
      'Cocokkan PV, bank sumber, rekening tujuan dan nominal. Buka rincian PV untuk memeriksa dokumen.',
    ],
    ...tracking,
    [
      '[data-pv-revise]',
      'Revisi daftar',
      'Perbaiki daftar sesuai alasan pengembalian sebelum mengajukan ulang.',
    ],
    [
      '[data-pv-complete]',
      'Tandai selesai',
      'Lakukan ini hanya setelah pembayaran seluruh PV dalam daftar selesai.',
    ],
  ],
  builder: [
    ['#pvl-company', 'Perusahaan', 'Pilih satu PT untuk daftar ini.', 'PT ABC'],
    [
      '[aria-label^="Tambah PV ke"]',
      'Tambahkan PV per bank',
      'Pilih tombol pada bank sumber dana. Rekening penerima tetap mengikuti Paid To.',
      'Tambah PV ke BCA',
    ],
    [
      '#pvl-notes',
      'Catatan Finance',
      'Tambahkan keterangan untuk tim pembayaran bila diperlukan.',
      'Transfer setelah konfirmasi vendor',
    ],
    [
      '#pvl-finance-voucher',
      'Data Finance',
      'Pilih PV yang rincian pencatatannya ingin dilengkapi.',
      'PV/ABC/001',
    ],
    sign,
    submit,
  ],
  picker: [
    [
      '#pvl-search',
      'Cari PV',
      'Ketik nomor atau nama vendor. Hanya PV yang masih tersedia yang ditampilkan.',
      'PT ABC',
    ],
    ['#pvl-currency-filter', 'Mata uang', 'Batasi pilihan ke mata uang yang diinginkan.', 'Rp'],
    [
      '[aria-label="Pilihan PV"] [role=checkbox]',
      'Pilih dokumen',
      'Centang PV yang akan dibayar dari bank ini. Periksa total per mata uang.',
    ],
    [
      '[data-pv-add]',
      'Masukkan ke daftar',
      'Simpan untuk menambahkan pilihan ke tabel bank. Daftar belum diajukan.',
    ],
  ],
  approve: [
    sign,
    [
      'label[for=pv-confirm-approval]',
      'Konfirmasi',
      'Centang hanya setelah isi dokumen dan tanggung jawab Anda sudah sesuai.',
    ],
    [
      'button[type=submit]',
      'Tanda tangani',
      'Tombol ini mencatat persetujuan atas versi dokumen yang sedang ditampilkan.',
    ],
  ],
  return: [
    [
      '#pv-return-reason',
      'Alasan pengembalian',
      'Jelaskan bagian yang perlu dikoreksi dengan minimal 10 karakter.',
      'Mohon perbaiki nomor rekening vendor.',
    ],
    [
      'button[type=submit]',
      'Kembalikan',
      'Periksa alasan sebelum mengirim dokumen kembali kepada admin.',
    ],
  ],
  complete: [
    [
      '#payment-proof',
      'Bukti pembayaran',
      'Bila tersedia, pilih PDF atau gambar bukti transfer maksimal 10 MB.',
      'Bukti-transfer.pdf',
    ],
    [
      '#payment-note',
      'Catatan penyelesaian',
      'Cantumkan informasi untuk penelusuran pembayaran.',
      'Transfer BCA, referensi TRX001',
    ],
    [
      'label[for=payment-done]',
      'Konfirmasi pembayaran',
      'Cocokkan bukti dengan daftar lalu centang setelah seluruh pembayaran selesai.',
    ],
    ['button[type=submit]', 'Selesaikan', 'Simpan untuk mencatat pembayaran selesai.'],
  ],
  remove: [
    [
      'p',
      'Periksa nomor draft',
      'Pastikan nomor ini benar. Penghapusan draft tidak dapat dibatalkan.',
    ],
    [
      '[data-pv-delete]',
      'Hapus atau batalkan',
      'Pilih Hapus draft hanya jika sudah yakin. Pilih Batal untuk mempertahankannya.',
    ],
  ],
  attachment: [preview, close],
  source: [
    [
      '#pv-preview-invoice, #pv-source-selected',
      'Pilih file sumber',
      'Pilih dokumen yang ingin diperiksa.',
      'Invoice-Desember.pdf',
    ],
    preview,
    close,
  ],
  proof: [
    [
      '[data-slot=badge]',
      'Bukti persetujuan',
      'Cocokkan informasi penandatangan dengan tahap persetujuan.',
    ],
    [
      'img',
      'Verifikasi',
      'Periksa tanda tangan atau pindai QR yang tersedia untuk memeriksa keabsahannya.',
    ],
    close,
  ],
  verify: [
    [
      '[data-slot=badge]',
      'Hasil verifikasi',
      'Gunakan dokumen hanya jika persetujuan valid. Jika tidak valid, hubungi penerbit.',
    ],
    ['dl', 'Data penandatangan', 'Bandingkan nama, jabatan dan waktu dengan dokumen asli.'],
    [
      '[aria-label="Dokumen yang ditandatangani"]',
      'Identitas dokumen',
      'Pastikan nomor dan versi yang ditampilkan sesuai dengan dokumen Anda.',
    ],
  ],
  job: [
    [
      'input',
      'Jabatan penandatangan',
      'Masukkan jabatan yang akan tampil pada tanda tangan.',
      'Kepala Operasional',
    ],
    ['button[type=submit]', 'Simpan jabatan', 'Periksa ejaan jabatan sebelum menyimpan.'],
  ],
  code: [
    [
      '#required-employee-code',
      'Kode karyawan',
      'Isi kode sesuai data perusahaan. Huruf diubah menjadi kapital.',
      'EMP001',
    ],
    [
      'button[type=submit]',
      'Simpan dan lanjutkan',
      'Pastikan kode milik Anda sebelum melanjutkan proses.',
    ],
  ],
  peek: [
    ...documentSteps,
    [
      '[aria-label="Cetak PV"]',
      'Cetak dokumen',
      'Buka pilihan cetak untuk PV yang sudah selesai dibayar.',
    ],
    close,
  ],
  master: [
    ['#purchase-master-search', 'Cari data Accurate', 'Masukkan nama atau kode, lalu pilih Cari.'],
    [
      '[aria-label^="Daftar "][aria-label$=" Accurate"]',
      'Pilih hasil',
      'Cocokkan nama dan kode dengan dokumen sebelum memilih. Jika hasil kosong, coba kata kunci yang lebih pendek.',
    ],
    close,
  ],
} satisfies Record<string, Step[]>;
