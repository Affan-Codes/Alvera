import { ConfirmActionModal } from '@/components/admin/ConfirmActionModal';

interface OrderCancelConfirmProps {
  open: boolean;
  orderNumber: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function OrderCancelConfirm({
  open,
  orderNumber,
  onConfirm,
  onCancel,
}: OrderCancelConfirmProps) {
  return (
    <ConfirmActionModal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
      title={`Cancel order ${orderNumber}?`}
      description="Your order will be permanently cancelled."
      consequence="This action cannot be undone."
      confirmLabel="Yes, cancel order"
      onConfirm={async () => {
        await onConfirm();
      }}
      isDestructive
    />
  );
}
