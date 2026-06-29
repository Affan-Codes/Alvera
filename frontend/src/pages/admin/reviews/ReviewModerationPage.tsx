import { useCallback, useEffect, useMemo, useState } from "react"
import { CheckCircle, MessageSquare, XCircle } from "lucide-react"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { ConfirmActionModal } from "@/components/admin/ConfirmActionModal"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useModerateReviewMutation } from "@/hooks/mutations/useAdminMutations"
import { usePendingReviewsQuery } from "@/hooks/queries/useAdminQueries"
import { formatDate } from "@/utils/format"
import { useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/utils/queryKeys"

export default function ReviewModerationPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = usePendingReviewsQuery(page, 20)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [rejectOpen, setRejectOpen] = useState(false)
  const reviews = data?.items ?? []
  const selectedReview = reviews[selectedIndex]
  const moderateReview = useModerateReviewMutation()
  const queryClient = useQueryClient()
  const pagination = data?.pagination ?? {
    page,
    limit: 20,
    total: reviews.length,
    totalPages: 1,
  }

  useEffect(() => {
    if (selectedIndex >= reviews.length) {
      setSelectedIndex(0)
    }
  }, [reviews.length, selectedIndex])

  const approveSelectedReview = useCallback(async () => {
    if (!selectedReview) return
    await moderateReview.mutateAsync({
      reviewId: selectedReview._id,
      payload: { status: "APPROVED" },
    })
    await queryClient.invalidateQueries({
      queryKey: queryKeys.reviews.pending(page, 20),
    })
    setSelectedIndex((prev) =>
      prev < reviews.length - 1 ? prev + 1 : Math.max(0, prev - 1)
    )
  }, [selectedReview, moderateReview, queryClient, page, reviews.length])

  useEffect(() => {
    async function handleApprove() {
      await approveSelectedReview()
    }

    function handleKey(event: KeyboardEvent) {
      if (moderateReview.isPending) return
      if (event.key === "j" || event.key === "J") {
        setSelectedIndex((prev) => Math.min(reviews.length - 1, prev + 1))
      }
      if (event.key === "k" || event.key === "K") {
        setSelectedIndex((prev) => Math.max(0, prev - 1))
      }
      if (event.key === "a" || event.key === "A") {
        void handleApprove()
      }
      if (event.key === "r" || event.key === "R") {
        setRejectOpen(true)
      }
    }

    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [approveSelectedReview, reviews.length, moderateReview.isPending])

  const reviewAge = useMemo(() => {
    if (!selectedReview?.createdAt) return ""
    return formatDate(selectedReview.createdAt)
  }, [selectedReview])

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Review Moderation"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Reviews" }]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Review Moderation"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Reviews" }]}
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr,1.6fr]">
        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                Pending Reviews
              </h2>
              <span className="text-xs text-[color:var(--color-text-secondary)]">
                {pagination.total} pending
              </span>
            </div>
            {isLoading ? (
              <p className="text-sm text-[color:var(--color-text-secondary)]">
                Loading reviews...
              </p>
            ) : reviews.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-[color:var(--color-text-secondary)]">
                <MessageSquare className="size-5" />
                No pending reviews.
              </div>
            ) : (
              <>
                <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                  {reviews.map((review, index) => (
                    <button
                      key={review._id}
                      type="button"
                      onClick={() => setSelectedIndex(index)}
                      className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                        index === selectedIndex
                          ? "border-[color:var(--color-brand-primary)] bg-[color:var(--color-brand-primary-subtle)]"
                          : "border-[color:var(--color-border-subtle)] hover:bg-[color:var(--color-surface-elevated-hover)]"
                      }`}
                    >
                      <p className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                        {review.title}
                      </p>
                      <p className="text-xs text-[color:var(--color-text-secondary)]">
                        Rating {review.rating}/5 - {formatDate(review.createdAt)}
                      </p>
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-[color:var(--color-text-secondary)]">
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedIndex(0)
                        setPage((prev) => Math.max(1, prev - 1))
                      }}
                      disabled={pagination.page <= 1 || isLoading}
                    >
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedIndex(0)
                        setPage((prev) => Math.min(pagination.totalPages, prev + 1))
                      }}
                      disabled={pagination.page >= pagination.totalPages || isLoading}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="p-6">
            {!selectedReview ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-[color:var(--color-text-secondary)]">
                Select a review to view details.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                      Review
                    </p>
                    <p className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                      {selectedReview.title}
                    </p>
                  </div>
                  <span className="text-xs text-[color:var(--color-text-secondary)]">
                    {reviewAge}
                  </span>
                </div>
                <p className="text-sm text-[color:var(--color-text-body)]">
                  {selectedReview.comment}
                </p>
                <div className="rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] p-3 text-xs text-[color:var(--color-text-secondary)]">
                  <p>
                    Product:{" "}
                    <span className="font-medium text-[color:var(--color-text-primary)]">
                      {selectedReview.productName ?? selectedReview.productId}
                    </span>
                  </p>
                  <p>
                    Reviewer:{" "}
                    <span className="font-medium text-[color:var(--color-text-primary)]">
                      {selectedReview.userFullName ??
                        selectedReview.userEmail ??
                        selectedReview.userId}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => void approveSelectedReview()}
                    disabled={moderateReview.isPending}
                  >
                    <CheckCircle className="mr-2 size-4" />
                    Approve
                  </Button>
                  <ConfirmActionModal
                    title="Reject Review"
                    description="Reject this review and provide a moderation note."
                    requireReason
                    confirmLabel="Reject Review"
                    isDestructive
                    open={rejectOpen}
                    onOpenChange={setRejectOpen}
                    onConfirm={async (reason) => {
                      await moderateReview.mutateAsync({
                        reviewId: selectedReview._id,
                        payload: { status: "REJECTED", moderationNote: reason ?? "" },
                      })
                      await queryClient.invalidateQueries({
                        queryKey: queryKeys.reviews.pending(page, 20),
                      })
                      setSelectedIndex((prev) =>
                        prev < reviews.length - 1 ? prev + 1 : Math.max(0, prev - 1)
                      )
                    }}
                    trigger={
                      <Button variant="destructive">
                        <XCircle className="mr-2 size-4" />
                        Reject
                      </Button>
                    }
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
