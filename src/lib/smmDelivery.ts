import { addSmmOrder, getSmmBalance, getSmmOrder, getSmmServices, indoSmmEnabled, normalizeSmmStatus } from "./indosmm";
import { getSupabaseAdmin } from "./supabaseServerClient";
import { rateUnits } from "./smmPricing";

type Job = {
  order_item_id: string; order_id: string; service_id: string; target_link: string; quantity: number;
  provider_rate: number; currency: string; provider_order_id: string | null; status: string;
  next_check_at: string | null; submitted_at: string | null;
};

const retryAt = () => new Date(Date.now() + 5 * 60_000).toISOString();

export async function processSmmJob(job: Job) {
  if (!indoSmmEnabled() || !job.next_check_at || Date.parse(job.next_check_at) > Date.now()) return;
  const db = getSupabaseAdmin();

  if (job.status === "submitting") {
    const { error } = await db.from("smm_order_jobs").update({
      status: "review", message: "Hasil permintaan ke IndoSMM perlu diperiksa admin.",
    }).eq("order_item_id", job.order_item_id).eq("status", "submitting").lte("next_check_at", new Date().toISOString());
    if (error) throw error;
    return;
  }

  if (job.status === "queued") {
    try {
      const [offers, balance] = await Promise.all([getSmmServices(), getSmmBalance()]);
      const current = offers.find(offer => offer.id === job.service_id);
      const lockedRate = rateUnits(Number(job.provider_rate).toFixed(8));
      const currentRate = rateUnits(current?.rate);
      if (!current || !lockedRate || !currentRate || currentRate > lockedRate ||
          job.quantity < current.min || job.quantity > current.max || balance.currency !== job.currency ||
          balance.balance < Number(current.rate) * job.quantity / 1000) throw new Error("SMM preflight failed");
    } catch {
      const { error } = await db.from("smm_order_jobs").update({
        next_check_at: retryAt(), message: "Ketersediaan atau biaya layanan sedang diperiksa.",
      }).eq("order_item_id", job.order_item_id).eq("status", "queued");
      if (error) throw error;
      return;
    }

    const { data, error } = await db.rpc("claim_smm_job", { item_ref: job.order_item_id, next_action: "submit" }).maybeSingle();
    if (error) throw error;
    if (!data) return;
    const locked = data as Job;
    let providerOrderId = "";
    try {
      const result = await addSmmOrder(locked.service_id, locked.target_link, locked.quantity) as { order?: unknown } | null;
      providerOrderId = String(result?.order ?? "");
    } catch {
      // The API does not expose a caller-supplied idempotency key. A response
      // lost in transit must never cause another paid order to be created.
    }

    const validId = /^[1-9]\d{0,15}$/.test(providerOrderId);
    const { error: saveError } = await db.from("smm_order_jobs").update(validId ? {
      provider_order_id: providerOrderId, status: "processing", message: "Pesanan diterima IndoSMM.", next_check_at: retryAt(),
    } : {
      status: "review", message: "Admin sedang memeriksa apakah IndoSMM menerima pesanan.", next_check_at: new Date().toISOString(),
    }).eq("order_item_id", locked.order_item_id).eq("status", "submitting");
    if (saveError) throw saveError;
    return;
  }

  if (job.status !== "processing" || !job.provider_order_id) return;
  const { data, error } = await db.rpc("claim_smm_job", { item_ref: job.order_item_id, next_action: "status" }).maybeSingle();
  if (error) throw error;
  if (!data) return;
  const result = await getSmmOrder(job.provider_order_id)
    .then(value => normalizeSmmStatus(value, job.quantity, job.currency)).catch(() => null);
  if (!result) {
    const expired = job.submitted_at && Date.parse(job.submitted_at) < Date.now() - 7 * 24 * 60 * 60_000;
    if (expired) {
      const { error: updateError } = await db.from("smm_order_jobs").update({
        status: "review", message: "Status IndoSMM perlu diperiksa admin.",
      }).eq("order_item_id", job.order_item_id).eq("status", "processing");
      if (updateError) throw updateError;
    }
    return;
  }
  const messages = {
    completed: "Layanan SMM selesai dikirim.",
    processing: "Layanan SMM sedang diproses IndoSMM.",
    partial: "Layanan dikirim sebagian. Hubungi bantuan untuk penyelesaian.",
    failed: "IndoSMM membatalkan atau menolak layanan. Hubungi bantuan.",
    review: "Hasil pengiriman belum konsisten dan sedang diperiksa admin.",
  };
  const { error: saveError } = await db.from("smm_order_jobs").update({
    status: result.status, remains: result.remains, message: messages[result.status],
    next_check_at: result.status === "processing" ? retryAt() : new Date().toISOString(),
  }).eq("order_item_id", job.order_item_id).eq("provider_order_id", job.provider_order_id).eq("status", "processing");
  if (saveError) throw saveError;
}

export async function runSmmJobs(orderId: string) {
  const db = getSupabaseAdmin();
  const pending = await db.from("smm_order_jobs").select("*").eq("order_id", orderId);
  if (pending.error) throw pending.error;
  if (!pending.data.length) return [];
  await Promise.all((pending.data as Job[]).map(processSmmJob));
  const current = await db.from("smm_order_jobs").select("order_item_id,status,message").eq("order_id", orderId);
  if (current.error) throw current.error;
  return current.data;
}
