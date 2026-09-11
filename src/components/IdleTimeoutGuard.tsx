import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";

/** Flag lida pela tela de login para explicar por que a sessão caiu. */
export const IDLE_LOGOUT_FLAG = "clinicpro:idle-logout";

const DEFAULT_TIMEOUT_MIN = 30;
const WARNING_MIN = 1;

/** Permite acelerar o tempo em testes: localStorage.setItem("clinicpro:idleMinutes", "2") */
function getTimeoutMs() {
  const override = Number(localStorage.getItem("clinicpro:idleMinutes"));
  const minutes = Number.isFinite(override) && override > 0 ? override : DEFAULT_TIMEOUT_MIN;
  return minutes * 60_000;
}

const ACTIVITY_EVENTS = ["mousedown", "keydown", "touchstart", "scroll", "wheel", "visibilitychange"];

export function IdleTimeoutGuard() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const [warningOpen, setWarningOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);

  const warnTimer = useRef<number>();
  const logoutTimer = useRef<number>();
  const countdown = useRef<number>();

  const clearAll = useCallback(() => {
    window.clearTimeout(warnTimer.current);
    window.clearTimeout(logoutTimer.current);
    window.clearInterval(countdown.current);
  }, []);

  const expire = useCallback(async () => {
    clearAll();
    setWarningOpen(false);
    sessionStorage.setItem(IDLE_LOGOUT_FLAG, "1");
    await signOut();
    navigate("/login", { replace: true });
  }, [clearAll, navigate, signOut]);

  const startTimers = useCallback(() => {
    clearAll();
    setWarningOpen(false);
    const total = getTimeoutMs();
    const warnMs = Math.max(total - WARNING_MIN * 60_000, Math.floor(total / 2));

    warnTimer.current = window.setTimeout(() => {
      setSecondsLeft(Math.round((total - warnMs) / 1000));
      setWarningOpen(true);
      countdown.current = window.setInterval(() => {
        setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      }, 1000);
    }, warnMs);

    logoutTimer.current = window.setTimeout(() => {
      void expire();
    }, total);
  }, [clearAll, expire]);

  useEffect(() => {
    if (!session) {
      clearAll();
      setWarningOpen(false);
      return;
    }

    startTimers();

    const onActivity = () => {
      // Enquanto o aviso está aberto, só os botões do diálogo decidem.
      if (warningOpen) return;
      startTimers();
    };

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      clearAll();
    };
  }, [session, warningOpen, startTimers, clearAll]);

  if (!session) return null;

  return (
    <AlertDialog open={warningOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sua sessão vai expirar</AlertDialogTitle>
          <AlertDialogDescription>
            Detectamos que você está sem atividade há um tempo. Por segurança, sua sessão será encerrada em{" "}
            <strong>{secondsLeft}s</strong>. Deseja continuar conectado?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => void expire()}>Sair agora</AlertDialogCancel>
          <AlertDialogAction onClick={() => startTimers()}>Continuar conectado</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
