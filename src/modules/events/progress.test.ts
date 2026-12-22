import { describe, expect, it } from "vitest";
import { eventProgress, type ProgressInput } from "./progress";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const base: ProgressInput = {
  status: "published",
  applicationDeadline: d("2027-11-01"),
  startsAt: d("2027-12-20"),
  endsAt: d("2027-12-22"),
  stages: [{ kind: "training", startsAt: d("2027-12-01"), endsAt: d("2027-12-10") }],
  resultsAnnounced: false,
};

describe("etkinlik süreci", () => {
  it("tarih ilerledikçe durak ilerler ve sıradaki tarih değişir", () => {
    const at = (s: string) => eventProgress(base, d(s));
    expect(at("2027-10-01")).toEqual({ phase: 0, next: { label: "Son başvuruya", at: base.applicationDeadline } });
    expect(at("2027-11-15")).toMatchObject({ phase: 1, next: { label: "Eğitim kampına" } });
    expect(at("2027-12-05")).toMatchObject({ phase: 2, next: { label: "Game Jam'e" } });
    expect(at("2027-12-21")).toMatchObject({ phase: 3, next: { label: "Jam bitimine" } });
    expect(at("2027-12-25")).toEqual({ phase: 4, next: null });
  });

  it("yarışma aşaması tarihi etkinlik tarihinden önceliklidir", () => {
    const stages = [{ kind: "competition", startsAt: d("2027-12-01"), endsAt: d("2027-12-03") }];
    expect(eventProgress({ ...base, stages }, d("2027-12-02")).phase).toBe(3);
  });

  it("sonuçlar açıklandıysa veya arşivlendiyse son durak; tarih yoksa ilk durak", () => {
    expect(eventProgress({ ...base, resultsAnnounced: true }, d("2027-10-01")).phase).toBe(5);
    expect(eventProgress({ ...base, status: "archived" }, d("2027-10-01")).phase).toBe(5);
    expect(eventProgress({ status: "draft", applicationDeadline: null, startsAt: null, endsAt: null, stages: [], resultsAnnounced: false }, d("2027-01-01"))).toEqual({ phase: 0, next: null });
  });
});
