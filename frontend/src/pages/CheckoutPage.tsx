import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, RefreshCcw, ShieldCheck } from "lucide-react";
import {
  useCreateOrderMutation,
  useCreateRazorpayOrderMutation,
  useCancelOrderMutation,
  useVerifyPaymentMutation,
} from "@/hooks/mutations/useCheckoutMutations";
import { useCreateAddressMutation } from "@/hooks/mutations/useAddressMutations";
import { useOrderDetailQuery } from "@/hooks/queries/useOrderQueries";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { useAddressQuery } from "@/hooks/queries/useAddressQueries";
import { useCheckoutConfigQuery } from "@/hooks/queries/useConfigQueries";
import { useCartValidationQuery } from "@/hooks/queries/useCartQueries";
import { useCouponPreviewQuery } from "@/hooks/queries/useCouponQueries";
import { useCartStore, type CartItem } from "@/state/cart.store";
import { ROUTES, RAZORPAY_KEY_ID } from "@/utils/constants";
import { getErrorCode, getErrorMessage } from "@/utils/errors";
import { loadRazorpayScript } from "@/hooks/useRazorpay";
import { createCheckoutOrderIdempotencyKey } from "@/utils/idempotency";
import { PriceBreakdown } from "@/components/common/PriceBreakdown";
import { OrderItemRow } from "@/components/common/OrderItemRow";
import { OrderStatusBadge } from "@/components/common/OrderStatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { ShippingAddressForm } from "@/components/forms/ShippingAddressForm";
import { AddressSelector } from "@/components/checkout/AddressSelector";
import { CheckoutStepper } from "@/components/checkout/CheckoutStepper";
import { CouponInput } from "@/components/checkout/CouponInput";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { usePageMeta } from "@/hooks/usePageMeta";
import { STORE_EASE, fadeUp } from "@/utils/motion";
import { toast } from "@/utils/toast";
import type {
  Address,
  CreateOrderPayload,
  ShippingAddress,
  ValidateCartResponse,
  ValidatedCartItem,
} from "@/types";

function mapAddressToShipping(address: Address): ShippingAddress {
  return {
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? null,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
  };
}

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

  return `${parts.join(", ")}.`;
}

function toRupeeAmount(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

function buildCouponErrorText(error: unknown): string {
  const code = getErrorCode(error);
  const message = getErrorMessage(error, "We couldn't apply this coupon right now.");

  if (message === "Invalid or inactive coupon") {
    return "This coupon code is invalid or no longer active.";
  }
  if (message === "Coupon has expired") {
    return "This coupon has expired.";
  }
  if (message === "Order does not meet coupon minimum value") {
    return "This order does not meet the minimum value for this coupon.";
  }
  if (message === "Coupon usage limit reached for this user") {
    return "You have already used this coupon the maximum number of times.";
  }
  if (message === "Coupon usage limit exceeded") {
    return "This coupon has reached its usage limit.";
  }
  if (message === "Cart contains unavailable items") {
    return "Your bag changed. Review the latest items before applying a coupon.";
  }
  if (code === "VALIDATION_ERROR" || code === "CONFLICT") {
    return message;
  }

  return "We couldn't apply this coupon right now.";
}

export default function CheckoutPage() {
  usePageMeta("Checkout");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const replaceItems = useCartStore((state) => state.replaceItems);

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<ShippingAddress | null>(null);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [restoredOrder, setRestoredOrder] = useState(() => Boolean(searchParams.get("orderId")));
  const [isRazorpayOpen, setIsRazorpayOpen] = useState(false);
  const [couponInputValue, setCouponInputValue] = useState(() => searchParams.get("coupon") ?? "");
  const [couponSubmitError, setCouponSubmitError] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string>("");

  const activeOrderId = searchParams.get("orderId");
  const { data: me } = useMeQuery();
  const createOrderMutation = useCreateOrderMutation();
  const createRazorpayOrderMutation = useCreateRazorpayOrderMutation();
  const cancelOrderMutation = useCancelOrderMutation();
  const createAddressMutation = useCreateAddressMutation();
  const verifyPaymentMutation = useVerifyPaymentMutation();
  const { data: orderDetail, isLoading: isOrderLoading } = useOrderDetailQuery(activeOrderId);
  const { data: addresses = [], isLoading: isAddressesLoading } = useAddressQuery(
    Boolean(me?.user)
  );
  const { data: checkoutConfig } = useCheckoutConfigQuery();

  const cartValidationItems = useMemo(
    () =>
      items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    [items]
  );
  const {
    data: cartValidation,
    error: cartValidationError,
    isFetching: isValidatingCart,
    isLoading: isCartValidationLoading,
    isError: hasCartValidationError,
    refetch: refetchCartValidation,
  } = useCartValidationQuery(activeOrderId ? [] : cartValidationItems);

  const requestedCouponCode = (searchParams.get("coupon") ?? "").trim().toUpperCase();
  const couponPreviewPayload = useMemo(() => {
    if (activeOrderId || !requestedCouponCode || !cartValidation?.items.length) {
      return null;
    }

    return {
      couponCode: requestedCouponCode,
      items: cartValidation.items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    };
  }, [activeOrderId, cartValidation, requestedCouponCode]);
  const couponPreviewQuery = useCouponPreviewQuery(couponPreviewPayload);

  const isPaymentInProgress =
    createRazorpayOrderMutation.isPending || verifyPaymentMutation.isPending || isRazorpayOpen;
  const currentStep: 1 | 2 | 3 = !activeOrderId ? 1 : isPaymentInProgress ? 3 : 2;
  const isCouponValidationPending =
    Boolean(couponPreviewPayload) && couponPreviewQuery.isFetching;
  const appliedCouponCode =
    requestedCouponCode && couponPreviewQuery.isSuccess
      ? couponPreviewQuery.data.couponCode
      : null;
  const couponError =
    requestedCouponCode.length > 0
      ? couponSubmitError ??
        (couponPreviewQuery.isError ? buildCouponErrorText(couponPreviewQuery.error) : null)
      : null;

  const checkoutBaseSummary = useMemo(() => {
    if (!cartValidation || !checkoutConfig) {
      return null;
    }

    const subtotal = cartValidation.summary.subtotalPaise;
    const taxAmount = Math.round(subtotal * checkoutConfig.taxRate);
    const freeShippingThresholdPaise = Math.round(
      checkoutConfig.freeShippingThresholdRupees * 100
    );
    const shippingAmount =
      subtotal >= freeShippingThresholdPaise
        ? 0
        : Math.round(checkoutConfig.flatShippingFeeRupees * 100);

    return {
      subtotal,
      taxAmount,
      shippingAmount,
      totalAmount: subtotal + taxAmount + shippingAmount,
      currency: cartValidation.summary.currency,
    };
  }, [cartValidation, checkoutConfig]);

  const checkoutSummary = useMemo(() => {
    if (requestedCouponCode && couponPreviewQuery.data) {
      return {
        subtotal: couponPreviewQuery.data.subtotal,
        taxAmount: couponPreviewQuery.data.taxAmount,
        shippingAmount: couponPreviewQuery.data.shippingAmount,
        totalAmount: couponPreviewQuery.data.totalAmount,
        currency: couponPreviewQuery.data.currency,
        couponCode: couponPreviewQuery.data.couponCode,
        couponDiscountAmount: couponPreviewQuery.data.discountAmount,
      };
    }

    if (!checkoutBaseSummary) {
      return null;
    }

    return {
      ...checkoutBaseSummary,
      couponCode: null,
      couponDiscountAmount: 0,
    };
  }, [checkoutBaseSummary, couponPreviewQuery.data, requestedCouponCode]);

  const checkoutClientTotals = useMemo(() => {
    if (!checkoutSummary) {
      return null;
    }

    return {
      subtotal: toRupeeAmount(checkoutSummary.subtotal),
      taxAmount: toRupeeAmount(checkoutSummary.taxAmount),
      shippingAmount: toRupeeAmount(checkoutSummary.shippingAmount),
      totalAmount: toRupeeAmount(checkoutSummary.totalAmount),
    };
  }, [checkoutSummary]);

  const isCheckoutResolutionPending =
    !activeOrderId && (isCartValidationLoading || isValidatingCart || isCouponValidationPending);
  const hasUnresolvedCoupon =
    !activeOrderId && requestedCouponCode.length > 0 && !couponPreviewQuery.isSuccess;
  const canSubmitCheckout =
    !activeOrderId &&
    Boolean(checkoutClientTotals) &&
    !hasCartValidationError &&
    !isCheckoutResolutionPending &&
    !hasUnresolvedCoupon;

  useEffect(() => {
    const couponFromUrl = searchParams.get("coupon") ?? "";
    setCouponInputValue((currentValue) =>
      currentValue === couponFromUrl ? currentValue : couponFromUrl
    );
  }, [searchParams]);

  useEffect(() => {
    if (!cartValidation || activeOrderId) {
      return;
    }

    const reconciledItems = cartValidation.items.map(mapValidatedItemToCartItem);
    if (!areCartItemsEquivalent(items, reconciledItems)) {
      const message = buildReconciliationMessage(items, reconciledItems, cartValidation);
      replaceItems(reconciledItems);
      if (message) {
        toast.info("Checkout updated", message);
      }
    }
  }, [activeOrderId, cartValidation, items, replaceItems]);

  useEffect(() => {
    if (couponPreviewQuery.isSuccess) {
      setCouponSubmitError(null);
    }
  }, [couponPreviewQuery.isSuccess]);

  useEffect(() => {
    if (isAddressesLoading) return;
    if (!addresses.length) {
      setUseNewAddress(true);
      return;
    }
    if (!selectedAddressId) {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      if (def) {
        setSelectedAddressId(def.id);
        setSelectedAddress(mapAddressToShipping(def));
      }
      return;
    }
    const match = addresses.find((a) => a.id === selectedAddressId);
    if (match) setSelectedAddress(mapAddressToShipping(match));
  }, [addresses, selectedAddressId, isAddressesLoading]);

  const canProceed = items.length > 0 || Boolean(activeOrderId);

  function updateCheckoutSearchParams(nextValues: {
    orderId?: string | null;
    coupon?: string | null;
  }) {
    const nextParams = new URLSearchParams(searchParams);

    if ("orderId" in nextValues) {
      if (nextValues.orderId) {
        nextParams.set("orderId", nextValues.orderId);
      } else {
        nextParams.delete("orderId");
      }
    }

    if ("coupon" in nextValues) {
      if (nextValues.coupon) {
        nextParams.set("coupon", nextValues.coupon);
      } else {
        nextParams.delete("coupon");
      }
    }

    setSearchParams(nextParams, { replace: true });
  }

  function buildCreateOrderPayload(addressId: string): CreateOrderPayload | null {
    if (!checkoutClientTotals) {
      return null;
    }

    return {
      items: items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
      addressId,
      ...(appliedCouponCode ? { couponCode: appliedCouponCode } : {}),
      clientTotals: checkoutClientTotals,
    };
  }

  if (!canProceed) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="Checkout is empty"
          description="Add at least one product to proceed."
          actionLabel="Go to cart"
          onAction={() => navigate(ROUTES.cart)}
        />
      </div>
    );
  }

  async function handleCreateOrder(addressId: string, address?: ShippingAddress) {
    setErrorText("");
    if (address) setSelectedAddress(address);

    if (isCheckoutResolutionPending) {
      setErrorText("Checkout is still validating the latest price and availability.");
      return;
    }

    if (hasCartValidationError) {
      setErrorText(
        getErrorMessage(
          cartValidationError,
          "We couldn't confirm your bag. Retry validation before continuing."
        )
      );
      return;
    }

    if (hasUnresolvedCoupon) {
      setCouponSubmitError(
        couponError ?? "Apply a valid coupon or remove it before continuing."
      );
      return;
    }

    const payload = buildCreateOrderPayload(addressId);
    if (!payload) {
      setErrorText("Checkout totals are still loading. Please try again.");
      return;
    }

    try {
      const created = await createOrderMutation.mutateAsync({
        payload,
        idempotencyKey: createCheckoutOrderIdempotencyKey(payload),
      });
      updateCheckoutSearchParams({ orderId: created.orderId });
      setRestoredOrder(false);
    } catch (error) {
      const msg = getErrorMessage(error, "Unable to create order.");
      if (msg.toLowerCase().includes("coupon")) {
        setCouponSubmitError(buildCouponErrorText(error));
        setErrorText("");
        return;
      }
      setErrorText(msg);
    }
  }

  async function handleCreateOrderFromSelected() {
    if (!selectedAddressId) {
      setErrorText("Select a saved address to continue.");
      return;
    }
    await handleCreateOrder(selectedAddressId, selectedAddress ?? undefined);
  }

  async function handleCreateOrderFromNewAddress(address: ShippingAddress) {
    setErrorText("");
    try {
      const created = await createAddressMutation.mutateAsync(address);
      const mapped = mapAddressToShipping(created);
      setSelectedAddressId(created.id);
      setSelectedAddress(mapped);
      setUseNewAddress(false);
      await handleCreateOrder(created.id, mapped);
    } catch (error) {
      setErrorText(getErrorMessage(error, "Unable to save address."));
    }
  }

  async function handleCancelRestoredOrder() {
    if (!activeOrderId) return;
    setErrorText("");
    try {
      await cancelOrderMutation.mutateAsync(activeOrderId);
      updateCheckoutSearchParams({ orderId: null });
      setRestoredOrder(false);
    } catch (error) {
      setErrorText(getErrorMessage(error, "Unable to cancel order."));
    }
  }

  async function handleChangeAddress() {
    if (!activeOrderId) return;
    try {
      await cancelOrderMutation.mutateAsync(activeOrderId);
    } catch (error) {
      console.warn("Order cancel during address change failed:", getErrorMessage(error, "unknown"));
    }
    updateCheckoutSearchParams({ orderId: null });
    setRestoredOrder(false);
    setErrorText("");
  }

  function handleApplyCoupon(code: string) {
    const normalizedCode = code.trim().toUpperCase();
    setCouponSubmitError(null);
    setCouponInputValue(normalizedCode);
    updateCheckoutSearchParams({ coupon: normalizedCode });
  }

  function handleRemoveCoupon() {
    setCouponSubmitError(null);
    setCouponInputValue("");
    updateCheckoutSearchParams({ coupon: null });
  }

  async function handlePayNow() {
    if (!orderDetail) return;
    setErrorText("");

    try {
      const providerOrder = await createRazorpayOrderMutation.mutateAsync(orderDetail.order._id);
      if (providerOrder.status === "FREE_ORDER") {
        clearCart();
        navigate(`${ROUTES.orderConfirmation}?orderId=${orderDetail.order._id}`, {
          replace: true,
        });
        return;
      }
      if (!RAZORPAY_KEY_ID) {
        setErrorText("Payment configuration missing. Please contact support.");
        return;
      }
      if (!providerOrder.providerOrderId) {
        throw new Error("Payment provider order not available.");
      }
      await loadRazorpayScript();
      if (!window.Razorpay) throw new Error("Razorpay unavailable");

      const brandColor = getComputedStyle(document.documentElement)
        .getPropertyValue("--rzp-theme")
        .trim();

      const razorpay = new window.Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: providerOrder.amount,
        currency: providerOrder.currency,
        order_id: providerOrder.providerOrderId,
        name: "Aaysha Collections",
        description: `Order ${orderDetail.order.orderNumber}`,
        prefill: {
          name: selectedAddress?.fullName ?? me?.user.fullName,
          email: me?.user.email ?? "",
          contact: selectedAddress?.phone ?? me?.user.phone ?? "",
        },
        theme: brandColor ? { color: brandColor } : undefined,
        modal: {
          ondismiss: () => {
            setIsRazorpayOpen(false);
            setErrorText('Payment window dismissed. Click "Retry Payment" to try again.');
            toast.info("Payment dismissed", "Your order is saved. Retry when ready.");
          },
        },
        handler: (response) => {
          void verifyPaymentMutation
            .mutateAsync({
              orderId: orderDetail.order._id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            })
            .then(() => {
              setIsRazorpayOpen(false);
              clearCart();
              navigate(`${ROUTES.orderConfirmation}?orderId=${orderDetail.order._id}`, {
                replace: true,
              });
            })
            .catch((error: unknown) => {
              setIsRazorpayOpen(false);
              setErrorText(getErrorMessage(error, "Payment verification failed."));
            });
        },
      });

      razorpay.on?.("payment.failed", (response: { error?: { description?: string } }) => {
        setIsRazorpayOpen(false);
        setErrorText(response.error?.description ?? "Payment failed. Please retry.");
      });

      setIsRazorpayOpen(true);
      razorpay.open();
    } catch (error) {
      setErrorText(getErrorMessage(error, "Unable to initialize payment."));
    }
  }

  const payButtonLabel = errorText && !isPaymentInProgress
    ? "Retry Payment"
    : verifyPaymentMutation.isPending
      ? "Verifying payment..."
      : createRazorpayOrderMutation.isPending
        ? "Initializing..."
        : "Pay with Razorpay";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: STORE_EASE }}
      className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1.3fr_1fr] lg:px-8"
    >
      {/* Left Column */}
      <div className="rounded-[1.6rem] border border-border/50 bg-card/80 backdrop-blur [box-shadow:var(--shadow-md)] overflow-hidden">
        <div className="border-b border-border/30 px-6 py-5">
          <div className="mb-4">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">
              Checkout
            </h1>
          </div>
          <CheckoutStepper currentStep={currentStep} />
        </div>

        <div className="space-y-6 p-6">
          <AnimatePresence mode="wait">
            {!activeOrderId ? (
              <motion.div
                key="checkout-step-address"
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                exit={{ opacity: 0, y: -8 }}
                className="space-y-5"
              >
                {!me?.user.isPhoneVerified && (
                  <div className="rounded-xl border border-[var(--color-state-warning)]/30 bg-[var(--color-state-warning-subtle)] px-4 py-3 text-sm text-foreground">
                    Phone verification required before checkout.{" "}
                    <Link
                      to={ROUTES.verifyPhone}
                      className="font-medium underline underline-offset-2"
                    >
                      Verify now
                    </Link>
                  </div>
                )}

                {hasCartValidationError ? (
                  <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-state-warning)]/40 bg-[var(--color-state-warning-subtle)] px-4 py-3 text-sm text-foreground">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--color-state-warning)]" />
                      <span>
                        {getErrorMessage(
                          cartValidationError,
                          "We couldn't confirm the latest price and stock. Retry before continuing."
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

                {isAddressesLoading ? (
                  <LoadingSpinner label="Loading saved addresses..." />
                ) : useNewAddress ? (
                  <div className="space-y-4">
                    <ShippingAddressForm
                      disabled={
                        createOrderMutation.isPending ||
                        createAddressMutation.isPending ||
                        !me?.user.isPhoneVerified ||
                        !canSubmitCheckout
                      }
                      onSubmit={(address) => void handleCreateOrderFromNewAddress(address)}
                    />
                    {addresses.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full text-[11px] uppercase tracking-[0.12em]"
                        disabled={
                          createOrderMutation.isPending || createAddressMutation.isPending
                        }
                        onClick={() => setUseNewAddress(false)}
                      >
                        Use saved address
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <AddressSelector
                      addresses={addresses}
                      selectedId={selectedAddressId}
                      onSelect={(address) => {
                        setSelectedAddressId(address.id);
                        setSelectedAddress(mapAddressToShipping(address));
                        setErrorText("");
                      }}
                      disabled={
                        createOrderMutation.isPending ||
                        !me?.user.isPhoneVerified ||
                        isCheckoutResolutionPending
                      }
                    />
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={() => void handleCreateOrderFromSelected()}
                        disabled={
                          createOrderMutation.isPending ||
                          !selectedAddressId ||
                          !me?.user.isPhoneVerified ||
                          !canSubmitCheckout
                        }
                        className="rounded-full text-[11px] font-medium uppercase tracking-[0.14em]"
                      >
                        {createOrderMutation.isPending
                          ? "Creating order..."
                          : isCheckoutResolutionPending
                            ? "Checking latest totals..."
                            : "Continue to Review"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full text-[11px] uppercase tracking-[0.12em]"
                        onClick={() => setUseNewAddress(true)}
                        disabled={createOrderMutation.isPending}
                      >
                        Add new address
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    Coupon Code
                  </p>
                  <CouponInput
                    appliedCode={appliedCouponCode}
                    value={couponInputValue}
                    disabled={createOrderMutation.isPending || hasCartValidationError}
                    isPending={isCouponValidationPending}
                    error={couponError}
                    onValueChange={(value) => {
                      setCouponSubmitError(null);
                      setCouponInputValue(value);
                    }}
                    onApply={handleApplyCoupon}
                    onRemove={handleRemoveCoupon}
                  />
                </div>

                {errorText && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                    {errorText}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="checkout-step-review"
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                exit={{ opacity: 0, y: -8 }}
                className="space-y-5"
              >
                {isOrderLoading ? (
                  <LoadingSpinner label="Fetching order details..." />
                ) : orderDetail ? (
                  <>
                    <div className="flex items-center justify-between rounded-xl border border-border/40 bg-[var(--color-surface-elevated)]/60 px-4 py-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                          Order
                        </p>
                        <p className="font-[family-name:var(--font-display)] text-lg font-semibold text-foreground">
                          {orderDetail.order.orderNumber}
                        </p>
                      </div>
                      <OrderStatusBadge status={orderDetail.order.status} />
                    </div>

                    <div className="rounded-xl border border-border/40 bg-[var(--color-surface-elevated)]/60 p-4 space-y-1">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-2">
                        Delivering to
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {orderDetail.order.shippingFullName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {orderDetail.order.shippingLine1}
                      </p>
                      {orderDetail.order.shippingLine2 && (
                        <p className="text-xs text-muted-foreground">
                          {orderDetail.order.shippingLine2}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {orderDetail.order.shippingCity},{" "}
                        {orderDetail.order.shippingState}{" "}
                        {orderDetail.order.shippingPincode}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {orderDetail.order.shippingPhone}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        Items
                      </p>
                      {orderDetail.items.map((item) => (
                        <OrderItemRow
                          key={item._id}
                          item={item}
                          currency={orderDetail.order.currency}
                        />
                      ))}
                    </div>

                    <Separator className="opacity-40" />

                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={() => void handlePayNow()}
                        disabled={
                          createRazorpayOrderMutation.isPending ||
                          verifyPaymentMutation.isPending ||
                          isRazorpayOpen
                        }
                        className="rounded-full text-[11px] font-medium uppercase tracking-[0.14em]"
                      >
                        <ShieldCheck className="mr-2 h-3.5 w-3.5" />
                        {payButtonLabel}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full text-[11px] uppercase tracking-[0.12em]"
                        disabled={cancelOrderMutation.isPending}
                        onClick={() => void handleChangeAddress()}
                      >
                         Change address
                      </Button>
                      {restoredOrder && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full text-[11px] uppercase tracking-[0.12em]"
                          disabled={cancelOrderMutation.isPending}
                          onClick={() => void handleCancelRestoredOrder()}
                        >
                          {cancelOrderMutation.isPending
                            ? "Cancelling..."
                            : "Cancel this order"}
                        </Button>
                      )}
                    </div>

                    {errorText && (
                      <div className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                        {errorText}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                    Order could not be loaded.
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right Column */}
      <div className="h-fit rounded-[1.6rem] border border-border/50 bg-card/80 backdrop-blur [box-shadow:var(--shadow-md)] overflow-hidden">
        <div className="border-b border-border/30 px-6 py-5">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-foreground">
            Order Summary
          </h2>
        </div>

        <div className="p-6">
          {orderDetail ? (
            <PriceBreakdown
              subtotal={orderDetail.order.subtotal}
              taxAmount={orderDetail.order.taxAmount}
              shippingAmount={orderDetail.order.shippingAmount}
              totalAmount={orderDetail.order.totalAmount}
              currency={orderDetail.order.currency}
              taxRate={checkoutConfig?.taxRate}
              couponCode={orderDetail.order.couponCode}
              couponDiscountAmount={orderDetail.order.couponDiscountAmount}
            />
          ) : checkoutSummary ? (
            <div className="space-y-3">
              <PriceBreakdown
                subtotal={checkoutSummary.subtotal}
                taxAmount={checkoutSummary.taxAmount}
                shippingAmount={checkoutSummary.shippingAmount}
                totalAmount={checkoutSummary.totalAmount}
                currency={checkoutSummary.currency}
                taxRate={checkoutConfig?.taxRate}
                couponCode={checkoutSummary.couponCode}
                couponDiscountAmount={checkoutSummary.couponDiscountAmount}
              />
              <p className="text-center text-[9px] uppercase tracking-[0.12em] text-muted-foreground/60">
                {isCouponValidationPending
                  ? "Validating coupon..."
                  : "Totals synced with current server pricing"}
              </p>
            </div>
          ) : (
            <LoadingSpinner
              label={
                hasCartValidationError
                  ? "Retry checkout validation to load totals."
                  : "Validating checkout totals..."
              }
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}
