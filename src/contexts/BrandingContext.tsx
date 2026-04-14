import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface BrandingConfig {
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  theme: "light" | "dark";
}

const DEFAULT_BRANDING: BrandingConfig = {
  logo_url: null,
  primary_color: "#1E3A8A",
  secondary_color: "#10B981",
  theme: "light",
};

interface BrandingContextType {
  branding: BrandingConfig;
  loading: boolean;
  refetch: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextType>({
  branding: DEFAULT_BRANDING,
  loading: true,
  refetch: async () => {},
});

export const useBranding = () => useContext(BrandingContext);

function hexToHsl(hex: string): string {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function applyBrandingToDOM(branding: BrandingConfig) {
  const root = document.documentElement;
  const primaryHsl = hexToHsl(branding.primary_color);
  const secondaryHsl = hexToHsl(branding.secondary_color);

  // Apply theme
  if (branding.theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }

  // Apply primary color
  root.style.setProperty("--primary", primaryHsl);
  root.style.setProperty("--ring", primaryHsl);
  root.style.setProperty("--sidebar-background", primaryHsl);
  root.style.setProperty("--chart-1", primaryHsl);

  // Derive sidebar accent from primary (slightly lighter)
  const parts = primaryHsl.split(" ");
  const hue = parts[0];
  root.style.setProperty("--sidebar-accent", `${hue} 60% 40%`);
  root.style.setProperty("--sidebar-border", `${hue} 50% 40%`);

  // Apply accent/secondary color
  root.style.setProperty("--accent", secondaryHsl);
  root.style.setProperty("--success", secondaryHsl);
  root.style.setProperty("--chart-2", secondaryHsl);
}

function clearBrandingFromDOM() {
  const root = document.documentElement;
  root.classList.remove("dark");
  const props = [
    "--primary", "--ring", "--sidebar-background", "--chart-1",
    "--sidebar-accent", "--sidebar-border", "--accent", "--success", "--chart-2",
  ];
  props.forEach((p) => root.style.removeProperty(p));
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { clinicId } = useAuth();
  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);

  const fetchBranding = async () => {
    if (!clinicId) {
      clearBrandingFromDOM();
      setBranding(DEFAULT_BRANDING);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("clinic_branding")
      .select("logo_url, primary_color, secondary_color, theme")
      .eq("clinic_id", clinicId)
      .maybeSingle();

    if (data) {
      const config: BrandingConfig = {
        logo_url: data.logo_url,
        primary_color: data.primary_color,
        secondary_color: data.secondary_color,
        theme: data.theme as "light" | "dark",
      };
      setBranding(config);
      applyBrandingToDOM(config);
    } else {
      clearBrandingFromDOM();
      setBranding(DEFAULT_BRANDING);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBranding();
  }, [clinicId]);

  return (
    <BrandingContext.Provider value={{ branding, loading, refetch: fetchBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}
