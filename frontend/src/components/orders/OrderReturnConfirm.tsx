import { ConfirmActionModal } from '@/components/admin/ConfirmActionModal';

interface OrderReturnConfirmProps {
  open: boolean;
  orderNumber: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function OrderReturnConfirm({
  open,
  orderNumber,
  onConfirm,
  onCancel,
}: OrderReturnConfirmProps) {
  return (
    <ConfirmActionModal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
      title={`Request return for ${orderNumber}?`}
      description="A return request will be submitted to our team. We will contact you within 48 hours with instructions."
      consequence=""
      confirmLabel="Submit return request"
      onConfirm={async () => {
        await onConfirm();
      }}
    />
  );
}
