# Veri modeli (ER) — Faz 1

```mermaid
erDiagram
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
    text slug UK
    enum status }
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
