# Rancangan Sistem Enterprise: Sistem Manajemen Gudang & Distribusi Rantai Pasok (Enterprise WMS)

Dokumen ini merupakan cetak biru (*blueprint*) arsitektur, rancangan halaman, desain basis data (ERD & Skema 14 Tabel), logika basis data, spesifikasi API, kontrak output AI, keamanan, operasional, serta timeline pengembangan untuk aplikasi web **Enterprise Warehouse Management System (SmartStock WMS)**.

Rancangan ini telah disesuaikan sepenuhnya dengan standar **Web Kelas Enterprise** pada **Kontrak Proyek Pemrograman Basis Data (Politeknik Negeri Lampung · D3 Manajemen Informatika · Minggu 10–16)** sebagaimana disyaratkan pada `index.html`.

---

## 1. Identitas & Tujuan Web (Tab 1: Identitas)

* **Judul Web:** Sistem Manajemen Gudang & Distribusi Rantai Pasok Kelas Enterprise (**SmartStock WMS**)
* **Pengguna Web & Peran (Multi-Role RBAC — 5 Peran):**
  1. **Staf Gudang (`warehouse_staff`):** Mencatat penerimaan barang masuk (*inbound*), mengajukan permintaan barang keluar/transfer (*outbound*), serta melakukan input hasil *stock opname*.
  2. **Supervisor Gudang (`warehouse_supervisor`):** Memeriksa dan memberikan **persetujuan/penolakan (*approval workflow*)** atas permintaan barang keluar, transfer antar-gudang, serta penyesuaian selisih *stock opname*.
  3. **Bagian Pembelian (`procurement`):** Mengelola *Purchase Order (PO)* ke supplier, memantau rekomendasi *restock* berbasis AI, dan melacak pemenuhan pengiriman supplier.
  4. **Administrator (`admin`):** Mengelola data induk (gudang, supplier, kategori, produk/SKU), mengelola pengguna & matriks hak akses (RBAC), memantau performa sistem, serta menjalankan backup/restore.
  5. **Auditor (`auditor`):** Memiliki akses baca-saja (*read-only*) terhadap kartu stok, laporan selisih opname, seluruh jejak audit (*audit logs*), dan verifikasi integritas *hash chain*.
* **Deskripsi Web** *(memenuhi syarat minimal 15 kata, maksimal 500 karakter)*:
  > Aplikasi web kelas enterprise untuk manajemen gudang dan distribusi rantai pasok yang mengelola stok multi-gudang secara real-time, transaksi masuk-keluar barang dengan persetujuan supervisor, rekonsiliasi stock opname, prediksi kebutuhan restock berbasis kecerdasan buatan, keamanan berlapis, serta jejak audit yang tidak dapat dipalsukan.
* **Tujuan Web** *(maksimal 300 karakter)*:
  > Mencegah selisih stok dan keterlambatan pasokan melalui transaksi mutasi barang yang atomik, alur persetujuan berjenjang yang akuntabel, prediksi restock berbasis AI, serta arsitektur basis data enterprise yang cepat, aman, dan tahan bencana.

---

## 2. Alur Pengguna & Proses Bisnis (*User Flow*)

```mermaid
flowchart TD
    A["Pengguna Buka Website"] --> B{"Sudah Login?"}
    B -- "Belum" --> C["Login / Register / Reset Password + MFA"]
    C --> D["Verifikasi RBAC & Sesi (user_sessions)"]
    B -- "Sudah" --> D
    D --> E["Dashboard KPI Gudang Sesuai Peran"]

    E -- "Procurement" --> F["Buat Purchase Order (purchase_orders)"]
    F --> G["Barang Datang -> Staf Gudang Input Inbound"]
    G --> H[("Trigger DB: Tambah Stok + Catat Audit Log")]

    E -- "Staf Gudang" --> I["Ajukan Outbound / Transfer / Stock Opname"]
    I --> J["Antrean Persetujuan Supervisor"]
    E -- "Supervisor Gudang" --> J
    J --> K{"Keputusan Supervisor"}
    K -- "Disetujui" --> L["Stored Procedure ACID + Row Lock FOR UPDATE"]
    L --> M[("Update inventory_stocks + Trigger Immutable Audit Log")]
    K -- "Ditolak" --> N["Status Rejected + Catat Alasan di Audit Log"]

    E -- "Procurement / Admin" --> O["Jalankan AI Demand Forecasting & Restock Advisor"]
    E -- "Auditor / Admin" --> P["Laporan Kartu Stok, Verifikasi Hash Chain & Backup DRP"]
```

---

## 3. Rancangan Halaman Web (Tab 2: Rancangan Web — 12 Halaman)

Memenuhi persyaratan minimal **12 halaman web** kelas enterprise:

| No | Route | Nama Halaman | Peran Akses | Fungsi Utama |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `/` | Landing Page | Publik | Profil sistem SmartStock WMS, ringkasan fitur enterprise, dan akses masuk |
| 2 | `/login` | Autentikasi & MFA | Publik | Login, registrasi, pemulihan kata sandi bertoken, verifikasi 2FA (TOTP), proteksi lockout |
| 3 | `/dashboard` | Dashboard KPI Gudang | Semua peran login | Ringkasan total SKU, nilai inventori, barang stok kritis, antrean approval, dan status audit |
| 4 | `/master/products` | Manajemen Produk & Kategori | `admin`, `procurement`, `warehouse_supervisor` | CRUD kategori produk, SKU, satuan, harga pokok, dan batas stok minimum (*reorder point*) |
| 5 | `/master/warehouses` | Manajemen Gudang & Supplier | `admin`, `procurement` | CRUD lokasi gudang/rak penyimpanan dan data induk supplier |
| 6 | `/inventory` | Monitoring Stok Real-Time | Semua peran login | Daftar stok per gudang/batch, filter stok kritis & mendekati kedaluwarsa, pencarian cepat |
| 7 | `/inbound` | Purchase Order & Barang Masuk | `procurement`, `warehouse_staff`, `admin` | Pembuatan PO ke supplier dan verifikasi penerimaan barang masuk ke gudang |
| 8 | `/outbound` | Permintaan Barang Keluar & Transfer | `warehouse_staff`, `warehouse_supervisor`, `admin` | Pengajuan barang keluar (*outbound*) atau transfer antar-gudang beserta pelacakan status |
| 9 | `/approvals` | Antrean Persetujuan (*Approval*) | `warehouse_supervisor`, `admin` | Persetujuan/penolakan transaksi outbound, transfer, dan penyesuaian *stock opname* secara atomik |
| 10 | `/opname` | Stock Opname & Rekonsiliasi | `warehouse_staff`, `warehouse_supervisor`, `auditor` | Input stok fisik, kalkulasi selisih otomatis, dan pengajuan penyesuaian stok |
| 11 | `/reports` | Laporan, Analitik & AI Restock | `admin`, `procurement`, `warehouse_supervisor`, `auditor` | Kartu stok, valuasi, perputaran barang, rekomendasi *restock* AI, dan ekspor CSV/PDF |
| 12 | `/audit-ops` | Audit Trail, RBAC & Operasional | `auditor`, `admin` | Inspeksi `audit_logs` + cek SHA-256 hash chain, manajemen pengguna/RBAC, health check, backup/restore |

---

## 4. Entity Relationship Diagram (ERD) — 14 Tabel

Struktur relasi basis data dirancang dalam bentuk **3NF** dengan tepat **14 tabel** yang mencakup autentikasi & RBAC, data induk gudang/produk/supplier, transaksi stok & *approval workflow*, serta jejak audit anti-pemalsuan.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "memiliki"
    ROLES ||--o{ ROLE_PERMISSIONS : "diberi"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "termasuk"
    USERS ||--o{ USER_SESSIONS : "membuka"
    USERS ||--o{ PURCHASE_ORDERS : "membuat_menyetujui"
    USERS ||--o{ STOCK_MOVEMENTS : "mengajukan_menyetujui"
    USERS ||--o{ STOCK_OPNAMES : "menghitung_menyetujui"
    USERS ||--o{ AUDIT_LOGS : "pelaku"

    PRODUCT_CATEGORIES ||--o{ PRODUCTS : "mengkategorikan"
    SUPPLIERS ||--o{ PURCHASE_ORDERS : "memasok"
    WAREHOUSES ||--o{ PURCHASE_ORDERS : "tujuan_gudang"
    WAREHOUSES ||--o{ INVENTORY_STOCKS : "menyimpan"
    PRODUCTS ||--o{ INVENTORY_STOCKS : "tercatat_di"
    WAREHOUSES ||--o{ STOCK_MOVEMENTS : "asal_tujuan"
    PRODUCTS ||--o{ STOCK_MOVEMENTS : "dimutasi"
    WAREHOUSES ||--o{ STOCK_OPNAMES : "diperiksa"
    PRODUCTS ||--o{ STOCK_OPNAMES : "dihitung"
```

---

## 5. Skema Lengkap 14 Tabel Basis Data (PostgreSQL)

Memenuhi persyaratan minimal **14 tabel basis data** kelas enterprise:

### A. Modul Autentikasi & Hak Akses (5 Tabel)

#### 1. Tabel `roles`
Menyimpan daftar peran pengguna sistem.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik peran |
| `code` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Kode peran (`warehouse_staff`, `warehouse_supervisor`, `procurement`, `admin`, `auditor`) |
| `name` | `VARCHAR(80)` | `NOT NULL` | Nama tampilan peran |
| `description` | `TEXT` | `NULL` | Deskripsi tanggung jawab peran |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |

#### 2. Tabel `permissions`
Menyimpan hak akses granular berbasis modul dan aksi.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik permission |
| `code` | `VARCHAR(80)` | `UNIQUE, NOT NULL` | Kode izin (contoh: `po:create`, `movement:approve`, `opname:approve`, `audit:read`) |
| `module` | `VARCHAR(50)` | `NOT NULL` | Nama modul (`auth`, `master`, `inventory`, `inbound`, `outbound`, `opname`, `report`, `audit`, `ops`) |
| `description` | `TEXT` | `NULL` | Penjelasan hak akses |

#### 3. Tabel `role_permissions`
Tabel relasi *many-to-many* antara peran (`roles`) dan izin (`permissions`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `role_id` | `INTEGER` | `PRIMARY KEY, FK (roles.id) ON DELETE CASCADE` | Referensi ke `roles` |
| `permission_id` | `INTEGER` | `PRIMARY KEY, FK (permissions.id) ON DELETE CASCADE` | Referensi ke `permissions` |

#### 4. Tabel `users`
Menyimpan akun pengguna beserta atribut keamanan berlapis (MFA, lockout, soft delete).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik pengguna |
| `role_id` | `INTEGER` | `FOREIGN KEY (roles.id), NOT NULL` | Peran pengguna |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama lengkap |
| `email` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Email login |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash password (*Argon2id / bcrypt*) |
| `mfa_enabled` | `BOOLEAN` | `DEFAULT FALSE` | Status aktivasi 2FA/TOTP |
| `mfa_secret_enc` | `TEXT` | `NULL` | Secret MFA terenkripsi |
| `failed_login_attempts` | `SMALLINT` | `DEFAULT 0, CHECK (>= 0)` | Penghitung gagal login (*brute-force lockout*) |
| `locked_until` | `TIMESTAMPTZ` | `NULL` | Batas waktu penguncian akun sementara |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Status aktif akun |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Penanda *soft delete* |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Diperbarui otomatis via trigger |

#### 5. Tabel `user_sessions`
Mengelola sesi login aktif, rotasi refresh token, serta pencabutan sesi (*token revocation*).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik sesi |
| `user_id` | `UUID` | `FOREIGN KEY (users.id) ON DELETE CASCADE` | Pemilik sesi |
| `refresh_token_hash` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Hash SHA-256 refresh token |
| `ip_address` | `INET` | `NULL` | Alamat IP klien |
| `user_agent` | `TEXT` | `NULL` | Informasi perangkat/browser |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Waktu kedaluwarsa sesi |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Waktu pencabutan sesi |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu sesi dimulai |

---

### B. Modul Data Induk / Master Data (4 Tabel)

#### 6. Tabel `warehouses`
Data induk lokasi gudang penyimpanan beserta kapasitas dan status operasional.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik gudang |
| `code` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Kode gudang (contoh: `WH-LPG-01`, `WH-JKT-02`) |
| `name` | `VARCHAR(120)` | `NOT NULL` | Nama gudang |
| `city` | `VARCHAR(80)` | `NOT NULL` | Kota lokasi gudang |
| `address` | `TEXT` | `NOT NULL` | Alamat lengkap |
| `capacity_units` | `INTEGER` | `NOT NULL, CHECK (capacity_units > 0)` | Kapasitas maksimal penyimpanan |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Status aktif gudang |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |

#### 7. Tabel `suppliers`
Data induk pemasok barang (*vendor*) untuk proses *Purchase Order*.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik supplier |
| `code` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Kode supplier (contoh: `SUP-001`) |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama perusahaan pemasok |
| `contact_name` | `VARCHAR(100)` | `NULL` | Nama narahubung (*PIC*) |
| `email` | `VARCHAR(255)` | `NULL` | Email bisnis supplier |
| `phone` | `VARCHAR(30)` | `NULL` | Nomor telepon supplier |
| `lead_time_days` | `SMALLINT` | `DEFAULT 3, CHECK (lead_time_days >= 0)` | Estimasi waktu pengiriman (hari) untuk kalkulasi AI restock |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Status aktif supplier |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |

#### 8. Tabel `product_categories`
Data induk pengelompokan kategori barang.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | ID unik kategori |
| `slug` | `VARCHAR(80)` | `UNIQUE, NOT NULL` | Slug unik (contoh: `elektronik`, `bahan-baku`, `kemasan`) |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama kategori produk |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Status aktif |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |

#### 9. Tabel `products`
Katalog master produk/SKU beserta satuan, harga pokok, dan ambang batas stok minimum.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik produk |
| `category_id` | `INTEGER` | `FOREIGN KEY (product_categories.id), NOT NULL` | Kategori produk |
| `sku` | `VARCHAR(60)` | `UNIQUE, NOT NULL` | *Stock Keeping Unit* unik |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama produk |
| `unit` | `VARCHAR(20)` | `NOT NULL` | Satuan (`pcs`, `box`, `kg`, `liter`, `pallet`) |
| `unit_cost` | `NUMERIC(14,2)` | `NOT NULL, CHECK (unit_cost >= 0)` | Harga pokok satuan untuk valuasi inventori |
| `min_stock_level` | `INTEGER` | `NOT NULL, DEFAULT 10, CHECK (min_stock_level >= 0)` | Batas stok kritis (*reorder point*) |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Penanda *soft delete* |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pembuatan |

---

### C. Modul Transaksi Inti & Approval Workflow (4 Tabel)

#### 10. Tabel `inventory_stocks`
Menyimpan saldo stok aktual per produk, gudang, rak, dan nomor *batch* (termasuk tanggal kedaluwarsa).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik baris stok |
| `warehouse_id` | `INTEGER` | `FOREIGN KEY (warehouses.id), NOT NULL` | Gudang penyimpanan |
| `product_id` | `UUID` | `FOREIGN KEY (products.id), NOT NULL` | Produk/SKU |
| `batch_number` | `VARCHAR(60)` | `NOT NULL` | Nomor batch/lot produksi |
| `rack_location` | `VARCHAR(40)` | `NOT NULL` | Kode lokasi rak (misal: `A-01-03`) |
| `quantity` | `INTEGER` | `NOT NULL, DEFAULT 0, CHECK (quantity >= 0)` | Saldo stok aktual (dijaga tidak pernah minus) |
| `expired_at` | `DATE` | `NULL` | Tanggal kedaluwarsa batch (opsional) |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu perubahan stok terakhir |
| *Unique Index* | `(warehouse_id, product_id, batch_number)` | `UNIQUE` | Mencegah duplikasi batch pada gudang yang sama |

#### 11. Tabel `purchase_orders`
Transaksi pemesanan barang ke supplier (*inbound procurement*) beserta rincian item dan status persetujuan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik PO |
| `po_number` | `VARCHAR(40)` | `UNIQUE, NOT NULL` | Nomor PO (contoh: `PO-202612-0001`) |
| `supplier_id` | `INTEGER` | `FOREIGN KEY (suppliers.id), NOT NULL` | Supplier pemasok |
| `warehouse_id` | `INTEGER` | `FOREIGN KEY (warehouses.id), NOT NULL` | Gudang tujuan penerimaan |
| `created_by` | `UUID` | `FOREIGN KEY (users.id), NOT NULL` | Staf pengadaan pembuat PO |
| `approved_by` | `UUID` | `FOREIGN KEY (users.id), NULL` | Penyetuju PO |
| `items_json` | `JSONB` | `NOT NULL` | Daftar item PO (`productId`, `sku`, `qtyOrdered`, `qtyReceived`, `unitCost`) |
| `total_amount` | `NUMERIC(16,2)` | `NOT NULL, CHECK (total_amount >= 0)` | Total nilai PO |
| `status` | `VARCHAR(25)` | `NOT NULL, CHECK (status IN ('draft','pending_approval','approved','received','cancelled'))` | Siklus hidup PO |
| `expected_date` | `DATE` | `NULL` | Estimasi tanggal kedatangan |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu dibuat |

#### 12. Tabel `stock_movements`
**Transaksi Mutasi & Approval Workflow**: mencatat seluruh permintaan & realisasi barang masuk (*inbound*), barang keluar (*outbound*), dan transfer antar-gudang.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik mutasi |
| `reference_no` | `VARCHAR(50)` | `UNIQUE, NOT NULL` | Nomor referensi dokumen (`INB-...`, `OUT-...`, `TRF-...`) |
| `movement_type` | `VARCHAR(20)` | `NOT NULL, CHECK (movement_type IN ('inbound','outbound','transfer'))` | Jenis mutasi stok |
| `product_id` | `UUID` | `FOREIGN KEY (products.id), NOT NULL` | Produk yang dimutasi |
| `source_warehouse_id` | `INTEGER` | `FOREIGN KEY (warehouses.id), NULL` | Gudang asal (wajib untuk `outbound` & `transfer`) |
| `target_warehouse_id` | `INTEGER` | `FOREIGN KEY (warehouses.id), NULL` | Gudang tujuan (wajib untuk `inbound` & `transfer`) |
| `batch_number` | `VARCHAR(60)` | `NOT NULL` | Nomor batch barang |
| `quantity` | `INTEGER` | `NOT NULL, CHECK (quantity > 0)` | Jumlah unit yang dimutasi |
| `requested_by` | `UUID` | `FOREIGN KEY (users.id), NOT NULL` | Staf pengaju transaksi |
| `approved_by` | `UUID` | `FOREIGN KEY (users.id), NULL` | Supervisor penyetuju |
| `status` | `VARCHAR(20)` | `NOT NULL, CHECK (status IN ('pending','approved','rejected','cancelled'))` | Status alur persetujuan |
| `notes` | `TEXT` | `NULL` | Catatan permintaan atau alasan penolakan |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu pengajuan |
| `decided_at` | `TIMESTAMPTZ` | `NULL` | Waktu keputusan persetujuan |

#### 13. Tabel `stock_opnames`
**Transaksi Rekonsiliasi & Approval Penyesuaian Stok**: membandingkan stok sistem dengan hasil hitung fisik di gudang.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | ID unik opname |
| `warehouse_id` | `INTEGER` | `FOREIGN KEY (warehouses.id), NOT NULL` | Gudang yang diperiksa |
| `product_id` | `UUID` | `FOREIGN KEY (products.id), NOT NULL` | Produk yang dihitung |
| `batch_number` | `VARCHAR(60)` | `NOT NULL` | Batch yang dihitung |
| `system_qty` | `INTEGER` | `NOT NULL, CHECK (system_qty >= 0)` | Jumlah tercatat di sistem saat pemeriksaan |
| `physical_qty` | `INTEGER` | `NOT NULL, CHECK (physical_qty >= 0)` | Jumlah fisik hasil perhitungan lapangan |
| `variance_qty` | `INTEGER` | `GENERATED ALWAYS AS (physical_qty - system_qty) STORED` | Selisih otomatis (`physical - system`) |
| `counted_by` | `UUID` | `FOREIGN KEY (users.id), NOT NULL` | Staf penghitung |
| `approved_by` | `UUID` | `FOREIGN KEY (users.id), NULL` | Supervisor penyetuju penyesuaian stok |
| `status` | `VARCHAR(20)` | `NOT NULL, CHECK (status IN ('submitted','approved','rejected'))` | Status persetujuan penyesuaian |
| `reason` | `TEXT` | `NULL` | Penjelasan penyebab selisih (rusak, hilang, salah catat) |
| `counted_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Waktu opname |
| `decided_at` | `TIMESTAMPTZ` | `NULL` | Waktu persetujuan |

---

### D. Modul Jejak Audit Anti-Pemalsuan (1 Tabel)

#### 14. Tabel `audit_logs`
Jejak audit bersifat *append-only* (ditolak `UPDATE`/`DELETE` oleh trigger DB) dengan **SHA-256 hash chain** anti-pemalsuan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Nomor urut kronologis |
| `actor_id` | `UUID` | `FOREIGN KEY (users.id), NULL` | Pengguna pelaku aksi (`NULL` untuk proses sistem) |
| `action` | `VARCHAR(50)` | `NOT NULL` | Jenis aksi (`INSERT`, `UPDATE`, `DELETE`, `APPROVE_MOVEMENT`, `APPROVE_OPNAME`, `LOGIN`, `EXPORT`) |
| `table_name` | `VARCHAR(60)` | `NOT NULL` | Nama tabel terdampak |
| `record_id` | `VARCHAR(64)` | `NOT NULL` | ID record terdampak |
| `old_data` | `JSONB` | `NULL` | Snapshot data sebelum perubahan |
| `new_data` | `JSONB` | `NULL` | Snapshot data sesudah perubahan |
| `ip_address` | `INET` | `NULL` | Alamat IP sumber aksi |
| `prev_hash` | `CHAR(64)` | `NOT NULL` | Hash SHA-256 baris `audit_logs` sebelumnya |
| `row_hash` | `CHAR(64)` | `UNIQUE, NOT NULL` | Hash SHA-256 baris ini (`prev_hash` + payload) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Timestamp immutable |

---

## 6. Pemetaan Lengkap ke 13 Tab Fitur `index.html` (Tab 3 – Tab 15)

| Tab `index.html` | Implementasi pada **SmartStock WMS** |
| :--- | :--- |
| **3. Login** | Hash password Argon2id/bcrypt, sesi `user_sessions`, rotasi refresh token, *account lockout* (`failed_login_attempts`, `locked_until`), reset password bertoken, dan 2FA/MFA (TOTP). |
| **4. Hak Akses** | RBAC 5 peran (`warehouse_staff`, `warehouse_supervisor`, `procurement`, `admin`, `auditor`) menggunakan `roles`, `permissions`, `role_permissions`; pemisahan tugas (*Segregation of Duties*: pengaju tidak boleh menyetujui mutasi sendiri); peran `auditor` khusus *read-only*. |
| **5. Data Induk** | CRUD lengkap `warehouses`, `suppliers`, `product_categories`, `products` dengan validasi SKU unik, pencarian, filter, pengurutan, dan soft delete/arsip. |
| **6. Transaksi** | Alur `purchase_orders` → `stock_movements` (`inbound`/`outbound`/`transfer`) → `inventory_stocks` dan `stock_opnames` dengan **Approval Workflow** wajib oleh Supervisor. |
| **7. Laporan** | Kartu stok per periode, valuasi inventori per gudang, laporan barang stok kritis & mendekati kedaluwarsa, rekap selisih opname, rekomendasi *restock* AI, serta ekspor **CSV & PDF**. |
| **8. Audit** | Tabel `audit_logs` *append-only* (trigger menolak `UPDATE`/`DELETE`), **SHA-256 hash chain** (`prev_hash` + `row_hash`), dan fitur verifikasi keutuhan rantai hash di `/audit-ops`. |
| **9. Logika Basis Data** | Triggers (`trg_audit_immutable`, `trg_prevent_negative_stock`, `trg_auto_audit`, `trg_update_timestamp`), Stored Procedures (`sp_approve_stock_movement`, `sp_approve_stock_opname`), Function (`fn_get_warehouse_valuation`), View (`vw_stock_card`), Materialized View (`mv_inventory_turnover_alerts`), `CHECK` constraints, `GENERATED` column, dan transaksi ACID dengan `SELECT ... FOR UPDATE`. |
| **10. Kinerja** | B-Tree & Composite Indexes (`stock_movements(status, created_at DESC)`, `inventory_stocks(warehouse_id, product_id)`), GIN Index (`purchase_orders.items_json` & full-text search `products`), Cursor Pagination, uji `EXPLAIN ANALYZE`, serta Materialized View untuk laporan volume besar. |
| **11. Kecerdasan Buatan** | **AI Demand Forecasting & Restock Advisor** (Google Gemini Structured Output): menganalisis histori mutasi keluar 30–90 hari + `lead_time_days` supplier untuk merekomendasikan kuantitas *restock*, mendeteksi barang *slow-moving*, dan menyusun prioritas pembelian. |
| **12. Layanan & API** | RESTful API terversi (`/api/v1/...`), validasi Zod, format respons konsisten (`{ success, data, meta, error }`), dokumentasi OpenAPI/Swagger, dan rate limiting. |
| **13. Keamanan** | Parameterized query (anti-SQLi), proteksi XSS/CSRF, HTTP Security Headers (`CSP`, `HSTS`, `X-Frame-Options`), validasi *Segregation of Duties*, enkripsi secret MFA, dan pencabutan sesi (*token revocation*). |
| **14. Pengalaman (UX)** | Desain responsif (desktop & mobile/tablet untuk staf gudang), aksesibilitas ARIA, *skeleton loading*, indikator warna status stok kritis/kedaluwarsa, serta cetak kartu stok/PO ke PDF. |
| **15. Operasional** | Health check `/api/v1/health`, skrip Backup & Restore (`pg_dump`/`pg_restore`) + dokumen Rencana Pemulihan Bencana (DRP), migrasi & seeding otomatis, dan logging terstruktur. |

---

## 7. Objek Logika Basis Data & Strategi Indexing (Tab 9 & Tab 10)

### A. Triggers, Stored Procedures, Functions & Views
1. **`trg_audit_immutable` (Trigger pada `audit_logs`):** Menolak perintah `UPDATE` atau `DELETE` dengan `RAISE EXCEPTION`.
2. **`trg_prevent_negative_stock` (Trigger pada `inventory_stocks`):** Validasi tambahan di level DBMS agar saldo `quantity` tidak pernah kurang dari 0 dalam kondisi konkurensi apa pun.
3. **`trg_auto_audit` (Trigger pada `inventory_stocks`, `stock_movements`, `stock_opnames`, `purchase_orders`):** Otomatis menulis snapshot `old_data`/`new_data` beserta SHA-256 `row_hash` ke `audit_logs`.
4. **`sp_approve_stock_movement(p_movement_id, p_approver_id, p_decision, p_notes)` (Stored Procedure ACID):**
   * Memvalidasi peran `warehouse_supervisor` / `admin` dan memastikan `p_approver_id <> requested_by` (*Segregation of Duties*).
   * Mengunci baris `inventory_stocks` dengan `SELECT ... FOR UPDATE` untuk mencegah *race condition*.
   * Memperbarui saldo stok (menambah untuk `inbound`, mengurangi untuk `outbound`, atau mengurangi asal & menambah tujuan untuk `transfer`) dan mengubah status `stock_movements` dalam satu transaksi atomik.
5. **`sp_approve_stock_opname(p_opname_id, p_approver_id, p_decision)` (Stored Procedure ACID):** Menyetujui hasil opname dan langsung menyinkronkan `inventory_stocks.quantity = physical_qty` secara atomik + mencatat audit.
6. **`fn_get_warehouse_valuation(p_warehouse_id INTEGER)` (Function):** Menghitung total nilai rupiah inventori pada suatu gudang (`SUM(quantity * unit_cost)`).
7. **`vw_stock_card` (View):** Menyajikan kartu stok historis lengkap (tanggal, referensi, SKU, gudang, jenis mutasi, kuantitas, pengaju, penyetuju).
8. **`mv_inventory_turnover_alerts` (Materialized View):** Agregasi produk dengan stok di bawah `min_stock_level`, batch mendekati kedaluwarsa (< 30 hari), dan laju konsumsi rata-rata harian untuk mempercepat dashboard & input AI.

### B. Strategi Indexing
* `idx_inventory_wh_prod` — B-Tree Composite pada `inventory_stocks(warehouse_id, product_id)`
* `idx_inventory_expired` — Partial B-Tree Index pada `inventory_stocks(expired_at) WHERE expired_at IS NOT NULL`
* `idx_movements_status_date` — B-Tree Composite pada `stock_movements(status, created_at DESC)`
* `idx_movements_prod_date` — B-Tree Composite pada `stock_movements(product_id, created_at DESC)`
* `idx_po_items_gin` — GIN Index pada `purchase_orders(items_json)`
* `idx_products_fts` — GIN Full-Text Index pada `to_tsvector('indonesian', sku || ' ' || name)`
* `idx_audit_table_time` — B-Tree Composite pada `audit_logs(table_name, created_at DESC)`

---

## 8. Spesifikasi API Endpoints (`/api/v1`)

* **Auth & Sesi:** `POST /api/v1/auth/{register, login, refresh, logout, reset-password}`, `GET /api/v1/auth/me`
* **Data Induk:** `CRUD /api/v1/master/warehouses`, `/api/v1/master/suppliers`, `/api/v1/master/categories`, `/api/v1/master/products`
* **Stok & Mutasi:** `GET /api/v1/inventory`, `GET/POST /api/v1/purchase-orders`, `POST /api/v1/purchase-orders/:id/receive`
* **Approval Workflow:** `GET/POST /api/v1/movements`, `POST /api/v1/movements/:id/decision` (via `sp_approve_stock_movement`), `GET/POST /api/v1/opnames`, `POST /api/v1/opnames/:id/decision` (via `sp_approve_stock_opname`)
* **Kecerdasan Buatan:** `POST /api/v1/ai/restock-forecast` — Analisis histori mutasi & rekomendasi PO berbasis Gemini Structured Output
* **Laporan, RBAC, Audit & Operasional:** `GET /api/v1/reports?format=json|csv`, `GET/POST /api/v1/admin/rbac`, `GET /api/v1/audit-logs`, `GET /api/v1/audit-logs/verify-chain`, `GET /api/v1/health`, `POST /api/v1/ops/backup`

---

## 9. Kontrak Data Output AI (JSON Schema — Restock Advisor)

```json
{
  "generatedAt": "2026-12-13T14:30:00Z",
  "summary": "Terdapat 3 SKU berisiko kehabisan stok dalam 7 hari ke depan pada Gudang Lampung; disarankan segera menerbitkan PO prioritas tinggi.",
  "restockRecommendations": [
    {
      "sku": "ELK-RTR-001",
      "productName": "Router Enterprise Dual-Band",
      "warehouseCode": "WH-LPG-01",
      "currentStock": 8,
      "avgDailyOutflow": 2.4,
      "estimatedDaysUntilStockout": 3,
      "recommendedOrderQty": 45,
      "priority": "high",
      "reason": "Stok di bawah batas minimum (15 unit) sementara lead time supplier 5 hari."
    }
  ],
  "expiryWarnings": [
    {
      "sku": "KMS-SEAL-04",
      "batchNumber": "BATCH-2026-01",
      "daysToExpire": 18,
      "action": "Prioritaskan pengeluaran metode FEFO (First Expired First Out)."
    }
  ]
}
```

---

## 10. Tech Stack & Rencana Pemulihan Bencana (DRP)

* **Frontend & Backend:** Next.js (App Router) + TypeScript + Tailwind CSS + Lucide Icons
* **Database & ORM:** PostgreSQL + Prisma ORM (dengan skrip SQL native untuk Triggers, Stored Procedures, Functions, Views, Materialized Views, dan GIN Indexes)
* **AI Provider:** Google Gemini API (`@google/genai`) dengan *Structured Output*
* **Validasi & Keamanan:** Zod, Argon2id/bcrypt, JWT + Refresh Token Rotation, TOTP MFA
* **Rencana Pemulihan Bencana (DRP):** Backup harian otomatis `pg_dump --format=custom` + checksum SHA-256 (retensi 30 hari), RPO ≤ 24 jam, RTO ≤ 1 jam, dan verifikasi pasca-restore via `/api/v1/health` serta `/api/v1/audit-logs/verify-chain`.

---

## 11. Timeline Pengembangan (Tab 16) & Fitur Unggulan (Tab 17)

| Minggu | Fokus Pengembangan | Deliverable Utama |
| :-: | :--- | :--- |
| **Minggu 10** | Skema DB, Login & RBAC | 14 tabel PostgreSQL + migrasi, seed 5 peran & izin, Login/MFA, RBAC |
| **Minggu 11** | Data Induk & Inventori | CRUD Gudang, Supplier, Kategori, Produk/SKU & tampilan stok multi-gudang |
| **Minggu 12** | Transaksi Inbound & Outbound | Modul PO (`purchase_orders`), permintaan `stock_movements`, dan validasi stok |
| **Minggu 13** | Approval Workflow & Stock Opname | `sp_approve_stock_movement` (row lock `FOR UPDATE`), `sp_approve_stock_opname`, *Segregation of Duties* |
| **Minggu 14** | Audit Trail & Logika DB | Trigger immutable `audit_logs` + SHA-256 hash chain, `vw_stock_card`, `mv_inventory_turnover_alerts` |
| **Minggu 15** | AI Restock, Laporan & Kinerja | Integrasi Gemini Restock Advisor, `/reports` (PDF/CSV), benchmark `EXPLAIN ANALYZE` |
| **Minggu 16** | Operasional & Demonstrasi Akhir | Health check, uji Backup/Restore (DRP), uji konkurensi stok, demonstrasi akhir |

### Fitur Unggulan (Tab 17: Ringkasan — ≥ 20 kata, ≤ 400 karakter)
> **Atomic Approval Workflow dengan Row-Level Locking (`FOR UPDATE`) terintegrasi Immutable SHA-256 Audit Trail & AI Restock Forecasting.** Kelompok memilih fitur ini untuk membuktikan ketangguhan basis data enterprise; pengujian dilakukan dengan simulasi transaksi keluar bersamaan agar stok tidak minus, penolakan modifikasi tabel audit oleh trigger, verifikasi rantai hash, dan prediksi restock otomatis.
