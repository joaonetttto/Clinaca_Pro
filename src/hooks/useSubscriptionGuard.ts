import { useSubscription } from "@/contexts/SubscriptionContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

/**
 * Hook que retorna uma função guard para bloquear ações de criação
 * quando a assinatura está vencida/cancelada.
 */
export function useSubscriptionGuard() {
  const { canCreate, isExpired } = useSubscription();
  const navigate = useNavigate();

  const guard = (action: string = "esta ação") => {
    if (!canCreate) {
      toast.error("Assinatura vencida", {
        description: `Renove sua assinatura para ${action}.`,
        action: {
          label: "Renovar",
          onClick: () => navigate("/minha-assinatura"),
        },
      });
      return false;
    }
    return true;
  };

  return { guard, canCreate, isExpired };
}
