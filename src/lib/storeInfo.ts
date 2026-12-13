export const communityUrl = "https://t.me/+whag47nE49ZhMmI1";
export const whatsappUrl = "https://wa.me/6285184657474";

export const reportLabels = { new: "Baru", reviewing: "Ditinjau", resolved: "Selesai" };
export type ReportStatus = keyof typeof reportLabels;

export interface StoreBanner {
  kind: "community" | "flash_sale";
  title: string;
  detail: string;
  ends_at: string | null;
  active: boolean;
}

export const defaultBanner: StoreBanner = {
  kind: "community",
  title: "Gabung komunitas iStore.com",
  detail: "Dapatkan info produk dan promo lewat Telegram.",
  ends_at: null,
  active: true,
};