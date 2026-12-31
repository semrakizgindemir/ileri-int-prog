# Veri modeli (ER)

Bu dosya migrasyonlar uygulanmış gerçek veritabanından üretildi: 73 tablo, 156 indeks, 9 tetikleyici. Şemanın kaynağı `src/modules/*/schema.ts` ve `db/migrations/`.

## Tasarım ilkeleri
- Her etkinlik verisi `event_id` taşır: yıllar birbirine karışmaz, arşiv bütün kalır.
- Mükerrer kayıtlar uygulamada değil veritabanında engellenir (aşağıdaki "Tekillik" listesi).
- Zaman `timestamptz` (UTC), para tamsayı kuruş.
- Değişmemesi gereken kayıtlar (denetim günlüğü, tema geçmişi, onaylı hakediş ve puan) tetikleyicilerle korunur.
- Yarışa açık işler (kontenjan, stok, kota) transaction + kilit kullanır.

## Kimlik ve yetki

```mermaid
erDiagram
  users ||--o{ audit_log : "actor_user_id"
  events ||--o{ audit_log : "event_id"
  events ||--o{ event_memberships : "event_id"
  users ||--o{ event_memberships : "user_id"
  users ||--o{ one_time_tokens : "user_id"
  users ||--o{ sessions : "user_id"
  audit_log {
    int8 id PK
    timestamptz at
    uuid actor_user_id FK
    text action
    text resource_type
    text resource_id
    uuid event_id FK
    jsonb metadata
  }
  event_memberships {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    event_role role
    timestamptz created_at
  }
  one_time_tokens {
    uuid id PK
    uuid user_id FK
    token_purpose purpose
    text token_hash
    timestamptz expires_at
    timestamptz used_at
    timestamptz created_at
  }
  rate_limits {
    text key PK
    timestamptz window_start PK
    int4 count
  }
  sessions {
    uuid id PK
    uuid user_id FK
    text token_hash
    text user_agent
    timestamptz created_at
    timestamptz last_seen_at
    timestamptz expires_at
    timestamptz revoked_at
  }
  users {
    uuid id PK
    text email
    text full_name
    text phone
    text password_hash
    timestamptz email_verified_at
    bool is_system_admin
    bool is_active
    timestamptz created_at
    timestamptz updated_at
  }
```

## Etkinlik ve yapılandırma

```mermaid
erDiagram
  events ||--o{ event_settings : "event_id"
  events ||--o{ event_showcase_items : "event_id"
  events ||--o{ event_stages : "event_id"
  events ||--o{ event_theme_versions : "event_id"
  events ||--o{ event_themes : "event_id"
  event_settings {
    uuid event_id PK,FK
    text key PK
    jsonb value
    uuid updated_by
    timestamptz updated_at
  }
  event_showcase_items {
    uuid id PK
    uuid event_id FK
    text kind
    text title
    text body
    text url
    text image_url
    int4 sort_order
    bool is_visible
    timestamptz created_at
    timestamptz updated_at
  }
  event_stages {
    uuid id PK
    uuid event_id FK
    text kind
    timestamptz starts_at
    timestamptz ends_at
    bool is_visible
    timestamptz updated_at
  }
  event_theme_versions {
    int8 id PK
    uuid event_id FK
    text palette
    text font
    text home_layout
    text hero_title
    text logo_url
    text cover_url
    text background_url
    uuid created_by
    timestamptz created_at
  }
  event_themes {
    uuid event_id PK,FK
    text palette
    text font
    text home_layout
    text hero_title
    text logo_url
    text cover_url
    timestamptz updated_at
    text background_url
  }
  events {
    uuid id PK
    text slug
    text name
    int4 year
    event_status status
    timestamptz created_at
    text kind
    text tagline
    text description
    text rules
    timestamptz application_deadline
    timestamptz starts_at
    timestamptz ends_at
    timestamptz updated_at
    timestamptz archived_at
    int8 archived_theme_version_id
    text location
    text contact
  }
```

## Başvuru, seçim, kabul

```mermaid
erDiagram
  applications ||--o{ admission_offers : "application_id"
  events ||--o{ admission_offers : "event_id"
  users ||--o{ admission_offers : "invited_by"
  users ||--o{ admission_offers : "user_id"
  applications ||--o{ application_evaluations : "application_id"
  users ||--o{ application_evaluations : "evaluator_user_id"
  events ||--o{ application_questions : "event_id"
  departments ||--o{ applications : "department_id"
  events ||--o{ applications : "event_id"
  faculties ||--o{ applications : "faculty_id"
  files ||--o{ applications : "transcript_file_id"
  users ||--o{ applications : "user_id"
  faculties ||--o{ departments : "faculty_id"
  events ||--o{ files : "event_id"
  users ||--o{ files : "owner_user_id"
  applications ||--o{ github_snapshots : "application_id"
  events ||--o{ selection_criteria : "event_id"
  applications ||--o{ selection_decisions : "application_id"
  users ||--o{ selection_decisions : "decided_by"
  events ||--o{ selection_decisions : "event_id"
  admission_offers {
    uuid id PK
    uuid event_id FK
    uuid application_id FK
    uuid user_id FK
    text category
    text status
    timestamptz expires_at
    timestamptz responded_at
    uuid invited_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  application_evaluations {
    uuid id PK
    uuid application_id FK
    uuid evaluator_user_id FK
    jsonb scores
    numeric total_score
    text private_note
    timestamptz updated_at
  }
  application_questions {
    uuid id PK
    uuid event_id FK
    text label
    bool required
    timestamptz created_at
  }
  applications {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    text status
    text student_status
    text full_name
    text student_no
    text phone
    uuid faculty_id FK
    uuid department_id FK
    int2 grade
    numeric gpa
    text category
    uuid transcript_file_id FK
    text github_username
    text portfolio_url
    text experience
    text technologies
    text motivation
    timestamptz created_at
    timestamptz updated_at
    jsonb answers
  }
  departments {
    uuid id PK
    uuid faculty_id FK
    text name
    int2 sort_order
  }
  faculties {
    uuid id PK
    text name
    int2 sort_order
  }
  file_contents {
    uuid storage_key PK "STORAGE_DRIVER=db iken içerik"
    bytea data
    timestamptz created_at
  }
  files {
    uuid id PK
    uuid owner_user_id FK
    uuid event_id FK
    text purpose
    text original_name
    text detected_type
    text mime_type
    int4 size_bytes
    text sha256
    uuid storage_key
    timestamptz created_at
    timestamptz deleted_at
  }
  github_snapshots {
    uuid application_id PK,FK
    text username
    text status
    int4 public_repos
    int4 followers
    int4 total_stars
    jsonb top_languages
    int2 computed_score
    text error_message
    timestamptz fetched_at
  }
  selection_criteria {
    uuid id PK
    uuid event_id FK
    text name
    int2 weight
    int2 max_score
    int2 sort_order
    timestamptz created_at
  }
  selection_decisions {
    uuid application_id PK,FK
    uuid event_id FK
    text decision
    int4 rank_order
    bool is_manual
    text reason
    uuid decided_by FK
    timestamptz decided_at
  }
```

## Eğitim, yoklama, ücret, yaratıcı girdi

```mermaid
erDiagram
  users ||--o{ attendance_history : "changed_by"
  attendance_records ||--o{ attendance_history : "record_id"
  events ||--o{ attendance_records : "event_id"
  users ||--o{ attendance_records : "recorded_by"
  training_sessions ||--o{ attendance_records : "session_id"
  users ||--o{ attendance_records : "user_id"
  events ||--o{ creative_inputs : "event_id"
  users ||--o{ creative_inputs : "user_id"
  users ||--o{ payroll_adjustments : "created_by"
  payroll_entries ||--o{ payroll_adjustments : "entry_id"
  events ||--o{ payroll_adjustments : "event_id"
  users ||--o{ payroll_entries : "approved_by"
  events ||--o{ payroll_entries : "event_id"
  training_sessions ||--o{ payroll_entries : "session_id"
  users ||--o{ payroll_entries : "user_id"
  events ||--o{ payroll_rates : "event_id"
  users ||--o{ payroll_rates : "updated_by"
  users ||--o{ payroll_rates : "user_id"
  training_sessions ||--o{ training_feedback : "session_id"
  users ||--o{ training_feedback : "user_id"
  training_sessions ||--o{ training_instructors : "session_id"
  users ||--o{ training_instructors : "user_id"
  training_sessions ||--o{ training_materials : "session_id"
  users ||--o{ training_materials : "uploaded_by"
  users ||--o{ training_questions : "answered_by"
  users ||--o{ training_questions : "author_user_id"
  training_sessions ||--o{ training_questions : "session_id"
  events ||--o{ training_sessions : "event_id"
  attendance_history {
    int8 id PK
    uuid record_id FK
    text previous_status
    text new_status
    uuid changed_by FK
    text reason
    timestamptz changed_at
  }
  attendance_records {
    uuid id PK
    uuid event_id FK
    uuid session_id FK
    uuid user_id FK
    text status
    text method
    text note
    uuid recorded_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  creative_inputs {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    jsonb concepts
    jsonb colors
    text sentence
    timestamptz created_at
    timestamptz updated_at
  }
  payroll_adjustments {
    uuid id PK
    uuid entry_id FK
    uuid event_id FK
    int4 delta_minutes
    numeric delta_amount
    text reason
    uuid created_by FK
    timestamptz created_at
  }
  payroll_entries {
    uuid id PK
    uuid event_id FK
    uuid session_id FK
    uuid user_id FK
    text role
    int4 planned_minutes
    int4 actual_minutes
    numeric hourly_rate
    numeric gross_amount
    text status
    uuid approved_by FK
    timestamptz approved_at
    timestamptz paid_at
    text payment_ref
    timestamptz created_at
    timestamptz updated_at
  }
  payroll_rates {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    numeric hourly_rate
    uuid updated_by FK
    timestamptz updated_at
  }
  training_feedback {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
    int2 rating
    text comment
    timestamptz created_at
  }
  training_instructors {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
    text role
    timestamptz created_at
  }
  training_materials {
    uuid id PK
    uuid session_id FK
    text title
    text kind
    text url
    text body
    uuid uploaded_by FK
    timestamptz created_at
  }
  training_questions {
    uuid id PK
    uuid session_id FK
    uuid author_user_id FK
    text question
    text answer
    uuid answered_by FK
    timestamptz answered_at
    timestamptz created_at
  }
  training_sessions {
    uuid id PK
    uuid event_id FK
    text title
    text description
    text location
    timestamptz starts_at
    timestamptz ends_at
    int4 planned_minutes
    timestamptz created_at
    timestamptz updated_at
  }
```

## Takım, jam, teslim

```mermaid
erDiagram
  users ||--o{ devlog_entries : "author_id"
  teams ||--o{ devlog_entries : "team_id"
  users ||--o{ game_finalizations : "finalized_by"
  games ||--o{ game_finalizations : "game_id"
  game_versions ||--o{ game_finalizations : "version_id"
  users ||--o{ game_versions : "created_by"
  games ||--o{ game_versions : "game_id"
  events ||--o{ games : "event_id"
  teams ||--o{ games : "team_id"
  events ||--o{ jam_deadlines : "event_id"
  users ||--o{ jam_deadlines : "extended_by"
  events ||--o{ jam_themes : "event_id"
  users ||--o{ jam_themes : "set_by"
  users ||--o{ support_requests : "answered_by"
  users ||--o{ support_requests : "author_id"
  events ||--o{ support_requests : "event_id"
  teams ||--o{ support_requests : "team_id"
  users ||--o{ team_changes : "by_user"
  events ||--o{ team_changes : "event_id"
  teams ||--o{ team_changes : "from_team_id"
  teams ||--o{ team_changes : "to_team_id"
  users ||--o{ team_changes : "user_id"
  users ||--o{ team_formation_runs : "created_by"
  events ||--o{ team_formation_runs : "event_id"
  teams ||--o{ team_links : "team_id"
  users ||--o{ team_links : "updated_by"
  events ||--o{ team_members : "event_id"
  teams ||--o{ team_members : "team_id"
  users ||--o{ team_members : "user_id"
  users ||--o{ team_tasks : "assignee_id"
  users ||--o{ team_tasks : "created_by"
  teams ||--o{ team_tasks : "team_id"
  events ||--o{ teams : "event_id"
  team_formation_runs ||--o{ teams : "run_id"
  devlog_entries {
    uuid id PK
    uuid team_id FK
    uuid author_id FK
    text body
    timestamptz created_at
  }
  game_finalizations {
    int8 id PK
    uuid game_id FK
    uuid version_id FK
    uuid finalized_by FK
    timestamptz finalized_at
  }
  game_versions {
    uuid id PK
    uuid game_id FK
    int4 version_no
    text kind
    text notes
    text entry_path
    text storage_prefix
    int4 file_count
    int4 total_bytes
    text build_status
    text build_error
    uuid created_by FK
    timestamptz created_at
  }
  games {
    uuid id PK
    uuid event_id FK
    uuid team_id FK
    text slug
    text title
    text description
    text genre
    text engine
    text github_url
    text status
    uuid final_version_id
    text review_note
    timestamptz created_at
    timestamptz updated_at
    text technologies
    text how_to_play
    text member_tasks
    text cover_url
    jsonb screenshots
    text video_url
    text download_url
  }
  jam_deadlines {
    uuid event_id PK,FK
    timestamptz submission_deadline
    timestamptz extended_deadline
    uuid extended_by FK
    text extended_reason
    timestamptz updated_at
  }
  jam_themes {
    uuid event_id PK,FK
    text theme
    timestamptz reveal_at
    uuid set_by FK
    timestamptz updated_at
  }
  support_requests {
    uuid id PK
    uuid event_id FK
    uuid team_id FK
    uuid author_id FK
    text category
    text subject
    text body
    text status
    text answer
    uuid answered_by FK
    timestamptz answered_at
    timestamptz created_at
  }
  team_changes {
    int8 id PK
    uuid event_id FK
    text type
    uuid user_id FK
    uuid from_team_id FK
    uuid to_team_id FK
    text reason
    uuid by_user FK
    timestamptz at
  }
  team_formation_runs {
    uuid id PK
    uuid event_id FK
    int8 seed
    jsonb params
    text status
    jsonb result
    uuid created_by FK
    timestamptz created_at
    timestamptz applied_at
  }
  team_links {
    uuid team_id PK,FK
    text github_repo_url
    uuid updated_by FK
    timestamptz updated_at
  }
  team_members {
    uuid id PK
    uuid team_id FK
    uuid event_id FK
    uuid user_id FK
    text role_in_team
    timestamptz joined_at
    timestamptz left_at
    text left_reason
  }
  team_tasks {
    uuid id PK
    uuid team_id FK
    text title
    text description
    text status
    uuid assignee_id FK
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  teams {
    uuid id PK
    uuid event_id FK
    text name
    uuid run_id FK
    timestamptz created_at
    text logo_url
    text profile
  }
```

## Jüri ve oylama

```mermaid
erDiagram
  awards ||--o{ award_results : "award_id"
  games ||--o{ award_results : "game_id"
  jury_criteria ||--o{ awards : "criterion_id"
  events ||--o{ awards : "event_id"
  users ||--o{ jury_assignments : "assigned_by"
  events ||--o{ jury_assignments : "event_id"
  games ||--o{ jury_assignments : "game_id"
  users ||--o{ jury_assignments : "juror_id"
  events ||--o{ jury_criteria : "event_id"
  events ||--o{ jury_criteria_sets : "event_id"
  users ||--o{ jury_criteria_sets : "locked_by"
  events ||--o{ jury_evaluations : "event_id"
  games ||--o{ jury_evaluations : "game_id"
  users ||--o{ jury_evaluations : "juror_id"
  jury_criteria ||--o{ jury_scores : "criterion_id"
  jury_evaluations ||--o{ jury_scores : "evaluation_id"
  events ||--o{ public_votes : "event_id"
  games ||--o{ public_votes : "game_id"
  users ||--o{ public_votes : "user_id"
  award_results {
    uuid id PK
    uuid award_id FK
    uuid game_id FK
    int4 place
    text note
  }
  awards {
    uuid id PK
    uuid event_id FK
    text name
    text kind
    int4 rank_n
    uuid criterion_id FK
    int2 sort_order
  }
  jury_assignments {
    uuid id PK
    uuid event_id FK
    uuid juror_id FK
    uuid game_id FK
    uuid assigned_by FK
    timestamptz assigned_at
  }
  jury_criteria {
    uuid id PK
    uuid event_id FK
    text key
    text label
    int2 weight
    int2 min_score
    int2 max_score
    int2 sort_order
    timestamptz created_at
  }
  jury_criteria_sets {
    uuid event_id PK,FK
    text status
    timestamptz locked_at
    uuid locked_by FK
    timestamptz announce_at
    bool results_published
    timestamptz voting_opens_at
    timestamptz voting_closes_at
  }
  jury_evaluations {
    uuid id PK
    uuid event_id FK
    uuid game_id FK
    uuid juror_id FK
    text status
    text feedback
    timestamptz approved_at
    timestamptz updated_at
  }
  jury_scores {
    uuid evaluation_id PK,FK
    uuid criterion_id PK,FK
    numeric score
  }
  public_votes {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    uuid game_id FK
    timestamptz voted_at
  }
```

## Duyuru, medya, belge

```mermaid
erDiagram
  users ||--o{ announcements : "created_by"
  events ||--o{ announcements : "event_id"
  events ||--o{ certificate_templates : "event_id"
  users ||--o{ certificate_templates : "updated_by"
  events ||--o{ certificates : "event_id"
  users ||--o{ certificates : "issued_by"
  users ||--o{ certificates : "revoked_by"
  users ||--o{ certificates : "user_id"
  users ||--o{ email_templates : "updated_by"
  events ||--o{ in_app_notifications : "event_id"
  users ||--o{ in_app_notifications : "user_id"
  users ||--o{ media_albums : "created_by"
  events ||--o{ media_albums : "event_id"
  users ||--o{ media_comments : "author_id"
  media_items ||--o{ media_comments : "media_id"
  media_albums ||--o{ media_items : "album_id"
  users ||--o{ media_items : "author_id"
  events ||--o{ media_items : "event_id"
  media_items ||--o{ media_likes : "media_id"
  users ||--o{ media_likes : "user_id"
  events ||--o{ media_reports : "event_id"
  media_items ||--o{ media_reports : "media_id"
  users ||--o{ media_reports : "reporter_id"
  users ||--o{ media_reports : "resolved_by"
  users ||--o{ media_tags : "created_by"
  media_items ||--o{ media_tags : "media_id"
  teams ||--o{ media_tags : "team_id"
  users ||--o{ media_tags : "user_id"
  announcements {
    uuid id PK
    uuid event_id FK
    text title
    text body
    jsonb audience_roles
    timestamptz publish_at
    text status
    uuid created_by FK
    timestamptz sent_at
    timestamptz created_at
    bool send_email
  }
  certificate_templates {
    uuid event_id PK,FK
    text kind PK
    text title
    text body
    text signer
    uuid updated_by FK
  }
  certificates {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    text kind
    text serial
    text verify_code
    text status
    jsonb snapshot
    uuid issued_by FK
    timestamptz issued_at
    uuid revoked_by FK
    timestamptz revoked_at
    text revoke_reason
  }
  email_outbox {
    uuid id PK
    text to_email
    text template
    jsonb payload
    email_status status
    int4 attempts
    text last_error
    timestamptz next_attempt_at
    timestamptz claimed_at
    timestamptz sent_at
    timestamptz created_at
  }
  email_templates {
    text key PK
    text subject
    text body
    uuid updated_by FK
    timestamptz updated_at
  }
  in_app_notifications {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    text kind
    text source_id
    text title
    text body
    text link
    timestamptz read_at
    timestamptz created_at
  }
  media_albums {
    uuid id PK
    uuid event_id FK
    text title
    text visibility
    uuid created_by FK
    timestamptz created_at
  }
  media_comments {
    uuid id PK
    uuid media_id FK
    uuid author_id FK
    text body
    text status
    timestamptz created_at
  }
  media_items {
    uuid id PK
    uuid album_id FK
    uuid event_id FK
    uuid author_id FK
    text image_url
    text caption
    text status
    timestamptz created_at
    text kind
  }
  media_likes {
    uuid media_id PK,FK
    uuid user_id PK,FK
    timestamptz created_at
  }
  media_reports {
    uuid id PK
    uuid event_id FK
    uuid media_id FK
    uuid reporter_id FK
    text reason
    text note
    text status
    uuid resolved_by FK
    timestamptz created_at
  }
  media_tags {
    uuid id PK
    uuid media_id FK
    uuid user_id FK
    uuid team_id FK
    uuid created_by FK
  }
```

## Bütçe ve operasyon

```mermaid
erDiagram
  users ||--o{ budget_expenses : "created_by"
  events ||--o{ budget_expenses : "event_id"
  budget_lines ||--o{ budget_expenses : "line_id"
  events ||--o{ budget_lines : "event_id"
  events ||--o{ equipment_loans : "event_id"
  inventory_items ||--o{ equipment_loans : "item_id"
  teams ||--o{ equipment_loans : "team_id"
  events ||--o{ inventory_items : "event_id"
  events ||--o{ meals : "event_id"
  users ||--o{ organizer_tasks : "assignee_id"
  events ||--o{ organizer_tasks : "event_id"
  events ||--o{ sponsor_contributions : "event_id"
  budget_expenses {
    uuid id PK
    uuid event_id FK
    uuid line_id FK
    int4 amount_kurus
    text description
    timestamptz spent_at
    bool is_void
    text void_reason
    uuid created_by FK
    timestamptz created_at
  }
  budget_lines {
    uuid id PK
    uuid event_id FK
    text category
    text title
    text type
    int4 planned_kurus
    timestamptz created_at
  }
  equipment_loans {
    uuid id PK
    uuid event_id FK
    uuid item_id FK
    uuid team_id FK
    int4 quantity
    timestamptz loaned_at
    timestamptz returned_at
  }
  inventory_items {
    uuid id PK
    uuid event_id FK
    text name
    int4 quantity
    int4 unit_cost_kurus
    text owner
    timestamptz created_at
  }
  meals {
    uuid id PK
    uuid event_id FK
    timestamptz served_at
    text title
    text menu
    int4 headcount
  }
  organizer_tasks {
    uuid id PK
    uuid event_id FK
    text title
    uuid assignee_id FK
    timestamptz due_at
    text status
    timestamptz created_at
  }
  sponsor_contributions {
    uuid id PK
    uuid event_id FK
    text sponsor_name
    text kind
    int4 amount_kurus
    text description
    text status
    timestamptz received_at
    timestamptz created_at
  }
```

## Tekillik kısıtları (mükerrer engeli)

| Tablo | Sütunlar |
|---|---|
| `admission_offers` | `application_id` |
| `application_evaluations` | `application_id, evaluator_user_id` |
| `application_questions` | `event_id, label` |
| `applications` | `(event_id, student_no) WHERE (status <> ALL (ARRAY['withdrawn'::text, 'rejected'::text]))` |
| `applications` | `event_id, user_id` |
| `applications` | `transcript_file_id` |
| `attendance_records` | `session_id, user_id` |
| `award_results` | `award_id, game_id` |
| `certificate_templates` | `event_id, kind` |
| `certificates` | `(event_id, user_id, kind) WHERE (status = 'valid'::text)` |
| `certificates` | `serial` |
| `certificates` | `verify_code` |
| `creative_inputs` | `event_id, user_id` |
| `departments` | `faculty_id, name` |
| `event_memberships` | `user_id, event_id, role` |
| `event_settings` | `event_id, key` |
| `event_stages` | `event_id, kind` |
| `events` | `slug` |
| `faculties` | `name` |
| `files` | `storage_key` |
| `game_versions` | `game_id, version_no` |
| `games` | `slug` |
| `games` | `team_id` |
| `in_app_notifications` | `user_id, kind, source_id` |
| `jury_assignments` | `juror_id, game_id` |
| `jury_criteria` | `event_id, key` |
| `jury_evaluations` | `game_id, juror_id` |
| `jury_scores` | `evaluation_id, criterion_id` |
| `media_likes` | `media_id, user_id` |
| `media_reports` | `media_id, reporter_id` |
| `media_tags` | `media_id, team_id` |
| `media_tags` | `media_id, user_id` |
| `one_time_tokens` | `token_hash` |
| `payroll_entries` | `session_id, user_id` |
| `payroll_rates` | `event_id, user_id` |
| `public_votes` | `event_id, user_id` |
| `rate_limits` | `key, window_start` |
| `selection_criteria` | `event_id, name` |
| `sessions` | `token_hash` |
| `team_formation_runs` | `(event_id) WHERE (status = 'applied'::text)` |
| `team_members` | `(event_id, user_id) WHERE (left_at IS NULL)` |
| `teams` | `event_id, name` |
| `training_feedback` | `session_id, user_id` |
| `training_instructors` | `session_id, user_id` |
| `users` | `email` |

## Tetikleyiciler

| Tablo | Tetikleyici | İşlev |
|---|---|---|
| `admission_offers` | `admission_offers_capacity_check` | `admission_offers_capacity_guard` |
| `audit_log` | `audit_log_no_update_delete` | `audit_log_immutable` |
| `equipment_loans` | `equipment_loans_stock` | `check_equipment_stock` |
| `event_theme_versions` | `theme_versions_no_update_delete` | `theme_versions_immutable` |
| `inventory_items` | `inventory_items_stock` | `check_equipment_stock` |
| `jury_criteria` | `jury_criteria_no_edit_when_locked` | `jury_criteria_locked_guard` |
| `jury_scores` | `jury_scores_no_edit_when_approved` | `jury_scores_locked_guard` |
| `payroll_adjustments` | `payroll_adjustments_no_update_delete` | `payroll_adjustments_append_only` |
| `payroll_entries` | `payroll_entries_guard` | `payroll_entry_immutable` |

## CHECK kısıtları
123 adet; durum listeleri, biçim (slug, https adres), aralık ve tutarlılık kuralları.
