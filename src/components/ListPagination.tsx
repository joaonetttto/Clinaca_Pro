import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ListPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Nome plural dos itens exibidos (ex: "pacientes") */
  itemLabel?: string;
  className?: string;
}

/**
 * Controles padrão de paginação (anterior/próxima + posição atual).
 * Puramente apresentacional — a paginação em si é feita no servidor.
 */
export const ListPagination = ({
  page,
  pageSize,
  total,
  onPageChange,
  itemLabel = "registros",
  className,
}: ListPaginationProps) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 ${className ?? ""}`}>
      <p className="text-xs text-muted-foreground">
        Exibindo <span className="font-medium text-foreground">{from}–{to}</span> de{" "}
        <span className="font-medium text-foreground">{total}</span> {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" />
          Anterior
        </Button>
        <span className="text-xs text-muted-foreground px-1">
          Página {page} de {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Próxima
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
