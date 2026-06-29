import { useNavigate } from "react-router";
import { EmptyState } from "@/components/common/EmptyState";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function NotFoundPage() {
  usePageMeta("Not Found");
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <EmptyState
        title="Page not found"
        description="The page you requested does not exist."
        actionLabel="Go home"
        onAction={() => navigate(ROUTES.home)}
      />
    </div>
  );
}
