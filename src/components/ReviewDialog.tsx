import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { StarRating } from "@/components/StarRating";
import { callFn } from "@/lib/api";
import { translateError } from "@/lib/errors";
import { invalidateReviews } from "@/lib/reviewsCache";
import type { ProfessionalReview } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: string;
  professionalName: string;
  /** Used to invalidate cached pagination after a review is created. */
  professionalId?: string;
  /** Optional callback when a review is successfully created. */
  onSubmitted?: () => void;
};

export function ReviewDialog({ open, onOpenChange, quoteId, professionalName, professionalId, onSubmitted }: Props) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existing, setExisting] = useState<ProfessionalReview | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    callFn<{ id: string; rating: number; comment: string | null; created_at: string } | null>("reviews-mine", { quote_id: quoteId })
      .then((r) => {
        if (r.data) {
          setExisting({ ...r.data, author_name: "", author_avatar: null });
          setRating(r.data.rating);
          setComment(r.data.comment ?? "");
        } else {
          setExisting(null);
          setRating(0);
          setComment("");
        }
      })
      .finally(() => setLoading(false));
  }, [open, quoteId]);

  const submit = async () => {
    if (rating < 1 || rating > 5) {
      toast.error("Selecione de 1 a 5 estrelas");
      return;
    }
    if (comment.length > 1000) {
      toast.error("Comentário muito longo (máx. 1000)");
      return;
    }
    setSubmitting(true);
    const r = await callFn("reviews-create", {
      quote_id: quoteId,
      rating,
      comment: comment.trim() || null,
    });
    setSubmitting(false);
    if (r.error) {
      toast.error(translateError(r.errorPayload ?? r.error));
      return;
    }
    toast.success("Avaliação enviada. Obrigado!");
    if (professionalId) invalidateReviews(professionalId);
    onOpenChange(false);
    onSubmitted?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Avaliar {professionalName}</DialogTitle>
          <DialogDescription>
            {existing
              ? "Você já avaliou este pedido. Não é possível editar a avaliação."
              : "Sua avaliação ajuda outras pessoas a escolherem profissionais."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label className="mb-2 block">Sua nota</Label>
              <StarRating value={rating} onChange={existing ? undefined : setRating} readOnly={!!existing} size="lg" />
            </div>
            <div>
              <Label htmlFor="review-comment" className="mb-2 block">Comentário (opcional)</Label>
              <Textarea
                id="review-comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Conte como foi o serviço…"
                maxLength={1000}
                disabled={!!existing}
              />
              <p className="mt-1 text-xs text-muted-foreground">{comment.length}/1000</p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          {!existing && (
            <Button onClick={submit} disabled={submitting || loading || rating === 0}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Enviar avaliação
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
