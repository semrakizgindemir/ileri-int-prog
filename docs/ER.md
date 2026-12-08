# Veri modeli (ER) — Faz 1–2

```mermaid
erDiagram
  events ||--o| event_themes : "teması"
  events ||--o{ event_settings : "ayarları"
  events ||--o{ event_stages : "aşamaları"
  events ||--o{ event_showcase_items : "vitrin"
  events ||--o{ event_theme_versions : "tema geçmişi"
  users ||--o{ event_memberships : "rolleri"
  events ||--o{ event_memberships : "üyeleri"
  users ||--o{ sessions : "oturumları"
  users ||--o{ one_time_tokens : "aktivasyon/sıfırlama"
  users ||--o{ audit_log : "yapan"
  users { uuid id PK
    text email UK "CHECK = lower(email)"
    text password_hash "null = aktivasyon bekliyor"
    bool is_system_admin
    bool is_active }
  events { uuid id PK
    text slug UK "CHECK biçim"
    enum status "yayında ise tarih zorunlu (CHECK)"
    timestamptz application_deadline
    timestamptz starts_at
    timestamptz ends_at }
  event_settings { uuid event_id PK
    text key PK "katalogdaki anahtar"
    jsonb value }
  event_stages { uuid id PK
    uuid event_id FK
    text kind "UNIQUE(event,kind), CHECK"
    timestamptz starts_at
    timestamptz ends_at
    bool is_visible }
  event_showcase_items { uuid id PK
    uuid event_id FK
    text kind "sponsor|instructor|organizer|faq"
    text title
    text url "CHECK https"
    int sort_order
    bool is_visible }
  event_theme_versions { bigint id PK "append-only (tetikleyici)"
    uuid event_id FK
    text palette
    text background_url }
  event_themes { uuid event_id PK
    text palette "CHECK"
    text font "CHECK"
    text logo_url "CHECK https"
    text cover_url "CHECK https" }
  event_memberships { uuid id PK
    uuid user_id FK
    uuid event_id FK
    enum role "UNIQUE(user,event,role)" }
  sessions { uuid id PK
    text token_hash "SHA-256; ham jeton yok"
    timestamptz expires_at
    timestamptz last_seen_at
    timestamptz revoked_at }
  one_time_tokens { uuid id PK
    text token_hash UK
    enum purpose
    timestamptz expires_at
    timestamptz used_at }
  audit_log { bigint id PK "append-only (tetikleyici)" }
  rate_limits { text key PK "hash'li anahtar" }
  email_outbox { uuid id PK
    enum status
    int attempts
    timestamptz next_attempt_at }
```

Tasarım notları: aynı kişide çok rol ve çok organizatör `event_memberships` ile; yetki etkinlik bazlıdır. Mükerrer üyelik, e-posta büyük/küçük harf farkı ve audit değişikliği veritabanı seviyesinde engellenir.
