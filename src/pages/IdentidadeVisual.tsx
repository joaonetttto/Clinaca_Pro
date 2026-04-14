import { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding, type BrandingConfig } from "@/contexts/BrandingContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Palette, Upload, Eye, Save, X, LayoutDashboard, Users, CalendarDays, FileText, Stethoscope, Sun, Moon,
} from "lucide-react";

const DEFAULT_BRANDING: BrandingConfig = {
  logo_url: null,
  primary_color: "#1E3A8A",
  secondary_color: "#10B981",
  theme: "light",
};

export default function IdentidadeVisual() {
  const { clinicId, clinicName } = useAuth();
  const { branding: currentBranding, refetch } = useBranding();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<BrandingConfig>(currentBranding);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(currentBranding);
    setLogoPreview(currentBranding.logo_url);
  }, [currentBranding]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 2MB");
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleCancel = () => {
    setDraft(currentBranding);
    setLogoFile(null);
    setLogoPreview(currentBranding.logo_url);
    toast.info("Alterações descartadas");
  };

  const handleApply = async () => {
    if (!clinicId) return;
    setSaving(true);
    try {
      let logoUrl = draft.logo_url;

      // Upload logo if changed
      if (logoFile) {
        const ext = logoFile.name.split(".").pop();
        const path = `${clinicId}/logo.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("clinic-logos")
          .upload(path, logoFile, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("clinic-logos").getPublicUrl(path);
        logoUrl = urlData.publicUrl;
      }

      // Upsert branding
      const { error } = await supabase
        .from("clinic_branding")
        .upsert({
          clinic_id: clinicId,
          logo_url: logoUrl,
          primary_color: draft.primary_color,
          secondary_color: draft.secondary_color,
          theme: draft.theme,
        }, { onConflict: "clinic_id" });

      if (error) throw error;

      await refetch();
      setLogoFile(null);
      toast.success("Identidade visual aplicada com sucesso!");
    } catch (err: any) {
      toast.error("Erro ao salvar: " + (err.message || "Tente novamente"));
    } finally {
      setSaving(false);
    }
  };

  const previewSidebarItems = [
    { icon: LayoutDashboard, label: "Dashboard" },
    { icon: Users, label: "Pacientes" },
    { icon: CalendarDays, label: "Agenda" },
    { icon: FileText, label: "Prontuário" },
  ];

  const isDark = draft.theme === "dark";
  const previewBg = isDark ? "#1a1f2e" : "#f1f5f9";
  const previewCard = isDark ? "#1e2536" : "#ffffff";
  const previewText = isDark ? "#e2e8f0" : "#1e293b";
  const previewMuted = isDark ? "#94a3b8" : "#64748b";

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Palette className="w-6 h-6" /> Identidade Visual
          </h1>
          <p className="text-muted-foreground text-sm">
            Personalize as cores e o logo da sua clínica. As alterações só são aplicadas ao clicar em "Aplicar alterações".
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Configuration Panel */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="w-5 h-5" /> Configuração
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Logo */}
              <div className="space-y-2">
                <Label>Logo da Clínica</Label>
                <div className="flex items-center gap-4">
                  <div
                    className="w-20 h-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-1" />
                    ) : (
                      <Upload className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1">
                    <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      Escolher imagem
                    </Button>
                    <p className="text-xs text-muted-foreground mt-1">PNG ou JPG, máximo 2MB</p>
                  </div>
                </div>
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileChange} />
              </div>

              {/* Colors */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="primary">Cor Primária</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      id="primary"
                      value={draft.primary_color}
                      onChange={(e) => setDraft({ ...draft, primary_color: e.target.value })}
                      className="w-10 h-10 rounded-lg border border-border cursor-pointer"
                    />
                    <Input
                      value={draft.primary_color}
                      onChange={(e) => setDraft({ ...draft, primary_color: e.target.value })}
                      className="font-mono text-sm"
                      maxLength={7}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="secondary">Cor Secundária</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      id="secondary"
                      value={draft.secondary_color}
                      onChange={(e) => setDraft({ ...draft, secondary_color: e.target.value })}
                      className="w-10 h-10 rounded-lg border border-border cursor-pointer"
                    />
                    <Input
                      value={draft.secondary_color}
                      onChange={(e) => setDraft({ ...draft, secondary_color: e.target.value })}
                      className="font-mono text-sm"
                      maxLength={7}
                    />
                  </div>
                </div>
              </div>

              {/* Theme */}
              <div className="space-y-2">
                <Label>Tema</Label>
                <div className="flex items-center gap-3">
                  <Sun className="w-4 h-4 text-muted-foreground" />
                  <Switch
                    checked={isDark}
                    onCheckedChange={(checked) => setDraft({ ...draft, theme: checked ? "dark" : "light" })}
                  />
                  <Moon className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{isDark ? "Escuro" : "Claro"}</span>
                </div>
              </div>

              {/* Reset */}
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => {
                  setDraft(DEFAULT_BRANDING);
                  setLogoFile(null);
                  setLogoPreview(null);
                }}
              >
                Restaurar padrão
              </Button>
            </CardContent>
          </Card>

          {/* Preview Panel */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Eye className="w-5 h-5" /> Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="rounded-xl overflow-hidden border border-border shadow-lg"
                style={{ backgroundColor: previewBg }}
              >
                <div className="flex h-[340px]">
                  {/* Mini Sidebar */}
                  <div
                    className="w-44 flex flex-col"
                    style={{ backgroundColor: draft.primary_color }}
                  >
                    <div className="flex items-center gap-2 px-3 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.15)" }}>
                      {logoPreview ? (
                        <img src={logoPreview} alt="" className="w-7 h-7 rounded-md object-contain bg-white/20 p-0.5" />
                      ) : (
                        <div className="w-7 h-7 rounded-md bg-white/20 flex items-center justify-center">
                          <Stethoscope className="w-4 h-4 text-white" />
                        </div>
                      )}
                      <span className="text-white text-xs font-bold truncate">
                        {clinicName || "ClinicPro"}
                      </span>
                    </div>
                    <div className="flex-1 py-2 px-2 space-y-0.5">
                      {previewSidebarItems.map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px]"
                          style={{
                            backgroundColor: i === 0 ? "rgba(255,255,255,0.15)" : "transparent",
                            color: "rgba(255,255,255," + (i === 0 ? "1" : "0.7") + ")",
                          }}
                        >
                          <item.icon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mini Content */}
                  <div className="flex-1 flex flex-col">
                    {/* Mini Header */}
                    <div className="h-9 border-b flex items-center justify-end px-3" style={{ backgroundColor: previewCard, borderColor: isDark ? "#2d3548" : "#e2e8f0" }}>
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: draft.secondary_color, opacity: 0.5 }} />
                    </div>

                    {/* Mini Dashboard */}
                    <div className="flex-1 p-3 space-y-2 overflow-hidden">
                      <p className="text-xs font-bold" style={{ color: previewText }}>Dashboard</p>
                      <div className="grid grid-cols-2 gap-2">
                        {["Pacientes", "Consultas", "Agendamentos", "Receita"].map((label, i) => (
                          <div
                            key={i}
                            className="rounded-lg p-2"
                            style={{ backgroundColor: previewCard, border: `1px solid ${isDark ? "#2d3548" : "#e2e8f0"}` }}
                          >
                            <p className="text-[9px]" style={{ color: previewMuted }}>{label}</p>
                            <p className="text-sm font-bold" style={{ color: previewText }}>{Math.floor(Math.random() * 100)}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          className="px-3 py-1 rounded-md text-[10px] font-medium text-white"
                          style={{ backgroundColor: draft.primary_color }}
                        >
                          Botão Primário
                        </button>
                        <button
                          className="px-3 py-1 rounded-md text-[10px] font-medium text-white"
                          style={{ backgroundColor: draft.secondary_color }}
                        >
                          Botão Secundário
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={handleCancel} disabled={saving}>
            <X className="w-4 h-4 mr-1" /> Cancelar
          </Button>
          <Button onClick={handleApply} disabled={saving}>
            <Save className="w-4 h-4 mr-1" /> {saving ? "Salvando..." : "Aplicar alterações"}
          </Button>
        </div>
      </div>
    </AppLayout>
  );
}
