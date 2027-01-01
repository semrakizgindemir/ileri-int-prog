import type { DemoAccount } from "@/modules/identity/demo";

// "Siteyi gez" sayfasının metinleri. Adresler db/seed'deki örnek etkinliklere gider; yalnızca DEMO_LOGIN açıkken kullanılır.
const OPEN = "game-jam-2027", CAMP = "game-jam-kamp-2026", ARCHIVE = "game-jam-2026";
const camp = (path = "") => `/panel/etkinlik/${CAMP}${path && `/${path}`}`;
const next = (path = "") => `/panel/etkinlik/${OPEN}${path && `/${path}`}`;

/** Gidilecek yer: hangi örnek hesapla, hangi sayfa. `as` yoksa herkese açık sayfadır. */
export type Stop = { label: string; as?: DemoAccount; to: string };

export const ROLES: ReadonlyArray<{ as: DemoAccount; who: string; does: string; tryIt: string; to: string }> = [
  { as: "aday", who: "Başvuran öğrenci", does: "Açık etkinliğe başvurur, transkriptini yükler, sonucunu izler.", tryIt: "Formu boş gönder, eksikler alanların altında çıksın.", to: `/etkinlik/${OPEN}/basvuru` },
  { as: "katilimci", who: "Katılımcı", does: "Takımıyla görevlerini yürütür, oyununu yükler, belgelerini indirir.", tryIt: "Sahnedeki bayraklara bak, sıradaki işi aç.", to: camp() },
  { as: "egitmen", who: "Eğitmen", does: "Oturumlarını, yoklamayı ve takımların yardım isteklerini yönetir.", tryIt: "Yoklamada QR kod üret, tam ekran yansıt.", to: camp() },
  { as: "yardimci", who: "Yardımcı eğitmen", does: "Eğitmene destek olur, soruları yanıtlar, hakedişini görür.", tryIt: "Destek taleplerinden birini yanıtla.", to: camp("jam") },
  { as: "juri", who: "Jüri üyesi", does: "Atanan oyunları oynar, ölçütlere göre puanlar.", tryIt: "Oyunu aç, puan ver, taslak kaydet.", to: camp("juri") },
  { as: "organizator", who: "Organizatör", does: "Başvurudan sertifikaya bütün etkinliği yürütür.", tryIt: "Sahneye bak: duran rüzgâr gülü (aydınlıkta yelkeni inik tekne) yardım bekleyen takım.", to: camp() },
  { as: "admin", who: "Sistem yöneticisi", does: "Etkinlik açar, kullanıcıları ve işlem kayıtlarını yönetir.", tryIt: "Denetim günlüğünde kimin ne yaptığını gör.", to: "/panel/yonetim/etkinlikler" },
];

/** Şartnamedeki 20 madde ve her birinin görüldüğü ekran (docs/REQUIREMENTS.md ile aynı sıra). */
export const WHERE: ReadonlyArray<{ title: string; stops: Stop[] }> = [
  { title: "Kullanıcı ve yetki yönetimi", stops: [{ label: "Kullanıcılar", as: "admin", to: "/panel/yonetim/kullanicilar" }, { label: "Üyeler ve roller", as: "organizator", to: camp("uyeler") }] },
  { title: "Etkinlik ve görsel tema", stops: [{ label: "Etkinlik sayfası", to: `/etkinlik/${OPEN}` }, { label: "Tema ayarı", as: "organizator", to: next("ayarlar/tema") }] },
  { title: "Başvuru formu ve doğrulama", stops: [{ label: "Başvuru formu", as: "aday", to: `/etkinlik/${OPEN}/basvuru` }, { label: "Zorunlu alan ayarı", as: "organizator", to: next("ayarlar/kurallar") }] },
  { title: "Aday değerlendirme ve seçim", stops: [{ label: "Başvurular", as: "organizator", to: next("basvurular") }] },
  { title: "Kabul ve katılım onayı", stops: [{ label: "Kabul ve davetler", as: "organizator", to: camp("kabul") }] },
  { title: "Eğitim kampı", stops: [{ label: "Oturumlar", as: "egitmen", to: camp("egitim") }] },
  { title: "Eğitmen ücretleri", stops: [{ label: "Ücretler", as: "organizator", to: camp("ucretler") }, { label: "Hakedişim", as: "egitmen", to: camp("ucretler") }] },
  { title: "Yoklama ve devam", stops: [{ label: "QR ile yoklama", as: "egitmen", to: camp("yoklama") }, { label: "Devam oranım", as: "katilimci", to: camp("yoklama") }] },
  { title: "Yaratıcı girdiler", stops: [{ label: "Girdilerim", as: "katilimci", to: camp("yaratici") }] },
  { title: "Takım oluşturma", stops: [{ label: "Takımlar", as: "organizator", to: camp("takimlar") }] },
  { title: "Game Jam süreci", stops: [{ label: "Görev panosu", as: "katilimci", to: camp("jam") }, { label: "Süreç yönetimi", as: "organizator", to: camp("jam") }] },
  { title: "Oyun teslimi ve yayını", stops: [{ label: "Oyunumuz", as: "katilimci", to: camp("oyun") }, { label: "Oyunu oyna", to: "/oyun/yanki-koridoru" }] },
  { title: "Jüri değerlendirmesi", stops: [{ label: "Puanlama", as: "juri", to: camp("juri") }, { label: "Jüri ve sonuçlar", as: "organizator", to: camp("juri") }] },
  { title: "Duyuru ve bildirim", stops: [{ label: "Duyurular", as: "organizator", to: camp("duyurular") }, { label: "E-posta kuyruğu", as: "admin", to: "/panel/yonetim/eposta" }] },
  { title: "Medya ve paylaşım", stops: [{ label: "Medya galerisi", as: "katilimci", to: camp("medya") }] },
  { title: "Sertifika ve belgeler", stops: [{ label: "Sertifikalar", as: "organizator", to: camp("sertifikalar") }, { label: "Belge doğrulama", to: "/sertifika/demoValidCertCode20260001" }] },
  { title: "Sponsor, kaynak ve bütçe", stops: [{ label: "Bütçe", as: "organizator", to: camp("butce") }] },
  { title: "Etkinlik arşivi", stops: [{ label: "Arşiv", to: "/arsiv" }, { label: "Arşivlenmiş etkinlik", to: `/arsiv/${ARCHIVE}` }] },
  { title: "Yönetim paneli ve istatistikler", stops: [{ label: "Raporlar", as: "organizator", to: camp("ozet") }] },
  { title: "Yapılandırma", stops: [{ label: "Etkinlik ayarları", as: "organizator", to: next("ayarlar") }] },
];
