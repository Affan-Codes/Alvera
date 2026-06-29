import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, RefreshCcw } from "lucide-react";
import { useCartStore } from "@/state/cart.store";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";
import { CartItemRow } from "@/components/cart/CartItemRow";
import { CartSummary } from "@/components/cart/CartSummary";
import { EmptyCart } from "@/components/cart/EmptyCart";
import { STORE_EASE } from "@/utils/motion";
import { useCartValidationQuery } from "@/hooks/queries/useCartQueries";
import type { CartItem } from "@/state/cart.store";
import { toast } from "@/utils/toast";
import { getErrorMessage } from "@/utils/errors";
import { Button } from "@/components/ui/button";
import type { ValidateCartResponse, ValidatedCartItem } from "@/types";

function mapValidatedItemToCartItem(item: ValidatedCartItem): CartItem {
  return {
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    variantId: item.variantId,
    sku: item.sku,
    size: item.size ?? undefined,
    color: item.color ?? undefined,
    unitPrice: item.unitPricePaise / 100,
    originalPrice:
      item.originalPricePaise !== null ? item.originalPricePaise / 100 : undefined,
    currency: item.currency,
    quantity: item.quantity,
    maxStock: item.maxStock,
    imageUrl: item.imageUrl ?? undefined,
  };
}

function areCartItemsEquivalent(currentItems: CartItem[], nextItems: CartItem[]): boolean {
  if (currentItems.length !== nextItems.length) {
    return false;
  }

  return currentItems.every((currentItem, index) => {
    const nextItem = nextItems[index];
    if (!nextItem) {
      return false;
    }

    return (
      currentItem.productId === nextItem.productId &&
      currentItem.productName === nextItem.productName &&
      currentItem.productSlug === nextItem.productSlug &&
      currentItem.variantId === nextItem.variantId &&
      currentItem.sku === nextItem.sku &&
      currentItem.size === nextItem.size &&
      currentItem.color === nextItem.color &&
      currentItem.unitPrice === nextItem.unitPrice &&
      currentItem.originalPrice === nextItem.originalPrice &&
      currentItem.currency === nextItem.currency &&
      currentItem.quantity === nextItem.quantity &&
      currentItem.maxStock === nextItem.maxStock &&
      currentItem.imageUrl === nextItem.imageUrl
    );
  });
}

function buildReconciliationMessage(
  currentItems: CartItem[],
  nextItems: CartItem[],
  validation: ValidateCartResponse
): string | null {
  const nextByVariantId = new Map(nextItems.map((item) => [item.variantId, item]));
  const removedCount = validation.removedItems.length;
  let quantityAdjustedCount = 0;
  let priceUpdatedCount = 0;

  for (const currentItem of currentItems) {
    const nextItem = nextByVariantId.get(currentItem.variantId);
    if (!nextItem) {
      continue;
    }

    if (currentItem.quantity !== nextItem.quantity) {
      quantityAdjustedCount += 1;
    }

    if (
      currentItem.unitPrice !== nextItem.unitPrice ||
      currentItem.originalPrice !== nextItem.originalPrice
    ) {
      priceUpdatedCount += 1;
    }
  }

  const parts: string[] = [];
  if (removedCount > 0) {
    parts.push(`${removedCount} unavailable ${removedCount === 1 ? "item was" : "items were"} removed`);
  }
  if (quantityAdjustedCount > 0) {
    parts.push(
      `${quantityAdjustedCount} ${quantityAdjustedCount === 1 ? "quantity was" : "quantities were"} adjusted`
    );
  }
  if (priceUpdatedCount > 0) {
    parts.push(`${priceUpdatedCount} ${priceUpdatedCount === 1 ? "price was" : "prices were"} refreshed`);
  }

  if (parts.length === 0) {
    return null;
  }

  return parts.join(", ") + ".";
}

export default function CartPage() {
  const items = useCartStore((state) => state.items);
  const removeItem = useCartStore((state) => state.removeItem);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const replaceItems = useCartStore((state) => state.replaceItems);
  const navigate = useNavigate();
  const cartValidationItems = items.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
  }));
  const {
    data: validation,
    error: validationError,
    isFetching: isValidatingCart,
    isLoading: isCartValidationLoading,
    isError: hasCartValidationError,
    refetch: refetchCartValidation,
  } = useCartValidationQuery(cartValidationItems);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  usePageMeta(totalItems > 0 ? `Bag (${totalItems})` : "Your Bag");

  useEffect(() => {
    if (!validation) {
      return;
    }

    const reconciledItems = validation.items.map(mapValidatedItemToCartItem);
    if (!areCartItemsEquivalent(items, reconciledItems)) {
      const message = buildReconciliationMessage(items, reconciledItems, validation);
      replaceItems(reconciledItems);
      if (message) {
        toast.info("Bag updated", message);
      }
    }
  }, [items, replaceItems, validation]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyCart onBrowse={() => navigate(ROUTES.home)} />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: STORE_EASE }}
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      {/* Page header */}
      <div className="relative overflow-hidden border-b border-border/30 py-8">
        {/* Subtle brand glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 20% 50%, var(--color-auth-orb-brand), transparent 60%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <Link
            to={ROUTES.home}
            className="group flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Shop
          </Link>
          <span className="h-3 w-px bg-border/50" />
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-none tracking-tight text-foreground">
            Your Bag
            <span className="ml-2 font-[family-name:var(--font-body)] text-base font-normal text-muted-foreground">
              ({totalItems} {totalItems === 1 ? "item" : "items"})
            </span>
          </h1>
        </div>
      </div>

      {hasCartValidationError ? (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[var(--color-state-warning)]/40 bg-[var(--color-state-warning-subtle)] px-4 py-3 text-sm text-foreground">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--color-state-warning)]" />
            <span>
              {getErrorMessage(
                validationError,
                "We couldn't confirm the latest price and stock. Retry before checkout."
              )}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refetchCartValidation();
            }}
          >
            Retry
            <RefreshCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : null}

      {/* Mobile: summary first, then items */}
      <div className="block py-6 lg:hidden">
        <CartSummary
          items={items}
          checkoutDisabled={isCartValidationLoading || isValidatingCart || hasCartValidationError}
          checkoutHelperText={
            hasCartValidationError
              ? "Retry bag validation before checkout."
              : isCartValidationLoading || isValidatingCart
                ? "Checking live price and availability..."
                : null
          }
        />
        <div className="mt-6">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <CartItemRow
                key={item.variantId}
                item={item}
                onRemove={removeItem}
                onQuantityChange={setQuantity}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Desktop: two-column fixed-height layout */}
      <div className="hidden lg:grid lg:grid-cols-[1fr_380px] lg:gap-8 lg:h-[calc(100vh-10rem)]">
        {/* Left: scrollable item list */}
        <div className="scrollbar-none overflow-y-auto py-8 pr-4">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <CartItemRow
                key={item.variantId}
                item={item}
                onRemove={removeItem}
                onQuantityChange={setQuantity}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Right: scrollable summary */}
        <div className="scrollbar-none overflow-y-auto py-8">
          <CartSummary
            items={items}
            checkoutDisabled={isCartValidationLoading || isValidatingCart || hasCartValidationError}
            checkoutHelperText={
              hasCartValidationError
                ? "Retry bag validation before checkout."
                : isCartValidationLoading || isValidatingCart
                  ? "Checking live price and availability..."
                  : null
            }
          />
        </div>
      </div>
    </motion.div>
  );
}
