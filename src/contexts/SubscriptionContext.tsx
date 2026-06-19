import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";
import { notify } from "@/lib/notifications";

export type SubscriptionStatus = "trial" | "ativa" | "vencida" | "cancelada";

export interface Subscription {
  id: string;
  clinic_id: string;
  plan: string;
  status: SubscriptionStatus;
  start_date: string;
  end_date: string;
  amount: number;
}

interface SubscriptionContextType {
  subscription: Subscription | null;
  loading: boolean;
  daysRemaining: number;
  isExpired: boolean;
  canCreate: boolean;
  refresh: () => Promise<void>;
  renew: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  subscription: null,
  loading: true,
  daysRemaining: 0,
  isExpired: false,
  canCreate: true,
  refresh: async () => {},
  renew: async () => {},
});

export const useSubscription = () => useContext(SubscriptionContext);

function diffDays(end: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endD = new Date(end + "T00:00:00");
  return Math.ceil((endD.getTime() - today.getTime()) / 86400000);
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { clinicId } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSub = useCallback(async () => {
    if (!clinicId) {
      setSubscription(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("clinic_id", clinicId)
      .maybeSingle();

    if (data) {
      let sub = data as unknown as Subscription;
      const remaining = diffDays(sub.end_date);
      // Auto-mark expired + notificação
      if (sub.status !== "cancelada" && remaining < 0 && sub.status !== "vencida") {
        await supabase.from("subscriptions").update({ status: "vencida" }).eq("id", sub.id);
        sub = { ...sub, status: "vencida" };
        notify({
          clinicId: sub.clinic_id,
          type: "alert",
          title: "Assinatura vencida",
          message: "Renove sua assinatura para continuar criando registros.",
          link: "/minha-assinatura",
          prefKey: "notify_subscription_expired",
        });
      } else if (sub.status !== "cancelada" && remaining >= 0 && remaining <= 3) {
        notify({
          clinicId: sub.clinic_id,
          type: "alert",
          title: "Assinatura próxima do vencimento",
          message: `Faltam ${remaining} ${remaining === 1 ? "dia" : "dias"} para o vencimento.`,
          link: "/minha-assinatura",
          prefKey: "notify_subscription_expiring",
        });
      }
      setSubscription(sub);
    }
    setLoading(false);
  }, [clinicId]);

  useEffect(() => { fetchSub(); }, [fetchSub]);

  const renew = async () => {
    if (!subscription) return;
    const today = new Date();
    const newEnd = new Date();
    newEnd.setDate(newEnd.getDate() + 30);
    const { error } = await supabase
      .from("subscriptions")
      .update({
        status: "ativa",
        start_date: today.toISOString().split("T")[0],
        end_date: newEnd.toISOString().split("T")[0],
      })
      .eq("id", subscription.id);
    if (!error) {
      const monthYear = today.toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" });
      await supabase.from("subscription_payments").insert({
        subscription_id: subscription.id,
        clinic_id: subscription.clinic_id,
        amount: subscription.amount,
        status: "paga",
        payment_method: "Cartão de Crédito",
        reference: `Mensalidade ${monthYear}`,
        billing_date: today.toISOString().split("T")[0],
        paid_at: today.toISOString(),
        gateway: "simulado",
      });
      await fetchSub();
    }
  };

  const daysRemaining = subscription ? diffDays(subscription.end_date) : 0;
  const isExpired = subscription?.status === "vencida" || subscription?.status === "cancelada";
  const canCreate = !isExpired;

  return (
    <SubscriptionContext.Provider value={{ subscription, loading, daysRemaining, isExpired, canCreate, refresh: fetchSub, renew }}>
      {children}
    </SubscriptionContext.Provider>
  );
}
