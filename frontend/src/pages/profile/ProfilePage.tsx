import {
  useCallback, useEffect, useRef, useState, type ChangeEvent,
} from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router';
import {
  ArrowLeft, Camera, CheckCircle2, ChevronRight,
  Eye, EyeOff, Loader2, Lock, MapPin, Pencil,
  Phone, Shield, Star, Trash2, User, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { userApi } from '@/api/user.api';
import type { UpdateProfilePayload } from '@/api/user.api';
import { INDIA_STATES, type IndiaState } from '@/constants/india-states';
import { authSessionService } from '@/services/auth-session.service';
import { useUserProfileQuery } from '@/hooks/queries/useUserQueries';
import { useAddressQuery } from '@/hooks/queries/useAddressQueries';
import {
  useCreateAddressMutation, useDeleteAddressMutation,
  useSetDefaultAddressMutation, useUpdateAddressMutation,
} from '@/hooks/mutations/useAddressMutations';
import {
  useChangePasswordMutation, useDeleteAvatarMutation, useUpdateProfileMutation,
} from '@/hooks/mutations/useUserMutations';
import {
  useSendPhoneOtpMutation, useVerifyPhoneOtpMutation,
} from '@/hooks/mutations/useAuthMutations';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { EmptyState } from '@/components/common/EmptyState';
import { SectionLabel } from '@/components/common/SectionLabel';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { AuthButtonMotion } from '@/components/auth/AuthButtonMotion';
import { PhoneOtpForm } from '@/components/forms/PhoneOtpForm';
import { AddressFormFields } from '@/components/forms/AddressFormFields';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  getAuthErrorText, getErrorCode, getErrorMessage,
} from '@/utils/errors';
import { queryKeys } from '@/utils/queryKeys';
import { toast } from '@/utils/toast';
import { ROUTES } from '@/utils/constants';
import { STORE_EASE } from '@/utils/motion';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { Address, CreateAddressPayload } from '@/types';

// -- Constants ---------------------------------------------------------------

const phoneRegex = /^\+?[1-9]\d{7,14}$/;
const pincodeRegex = /^\d{6}$/;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

type TabId = 'profile' | 'security' | 'addresses';
const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'profile',   label: 'Profile',   icon: <User className="h-4 w-4" /> },
  { id: 'security',  label: 'Security',  icon: <Shield className="h-4 w-4" /> },
  { id: 'addresses', label: 'Addresses', icon: <MapPin className="h-4 w-4" /> },
];

// -- Schemas -----------------------------------------------------------------

const profileSchema = z.object({
  name:  z.string().min(2, 'At least 2 characters').max(120).optional(),
  email: z.string().email('Enter a valid email').optional(),
  phone: z
    .string()
    .regex(phoneRegex, 'Use international format e.g. +919876543210')
    .or(z.literal(''))
    .optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Must include uppercase')
    .regex(/[a-z]/, 'Must include lowercase')
    .regex(/[0-9]/, 'Must include number')
    .regex(/[^A-Za-z0-9]/, 'Must include special character'),
  confirmPassword: z.string(),
}).refine((v) => v.newPassword === v.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
});

const addressSchema = z.object({
  fullName:  z.string().min(2, 'At least 2 characters').max(120),
  phone:     z.string().regex(phoneRegex, 'Use international format e.g. +919876543210'),
  pincode:   z.string().regex(pincodeRegex, 'Must be a 6-digit pincode'),
  state:     z.union([z.literal(''), z.enum(INDIA_STATES)]).refine((value) => value !== '', {
    message: 'Please select a state',
  }),
  district:  z.string().max(120),
  city:      z.string().min(2, 'Enter your city or locality (e.g. Andheri, Bandra)').max(120),
  line1:     z.string().min(3, 'At least 3 characters').max(200),
  line2:     z.string().max(200),
  landmark:  z.string().max(200),
  country:   z.literal('IN'),
  isDefault: z.boolean(),
});

type ProfileFormValues  = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;
type AddressFormValues  = z.input<typeof addressSchema>;
interface CloudinaryUploadResponse { secure_url?: string; public_id?: string; error?: { message?: string }; }

// -- Helpers -----------------------------------------------------------------

function formatMemberDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(d);
}
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}
function normalizeAddressDefaults(address?: Address | null): AddressFormValues {
  return {
    fullName:  address?.fullName  ?? '',
    phone:     address?.phone     ?? '',
    pincode:   address?.pincode   ?? '',
    state:     (address?.state as IndiaState | undefined) ?? '',
    district:  address?.district  ?? '',
    city:      address?.city      ?? '',
    line1:     address?.line1     ?? '',
    line2:     address?.line2     ?? '',
    landmark:  address?.landmark  ?? '',
    country:   'IN',
    isDefault: address?.isDefault ?? false,
  } as AddressFormValues;
}

// -- ProfileAddressForm - defined BEFORE ProfilePage for Vite HMR ------------

interface ProfileAddressFormProps {
  defaultValues?: AddressFormValues;
  onSubmit: (values: AddressFormValues) => void | Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  showDefaultToggle?: boolean;
}

function ProfileAddressForm({
  defaultValues, onSubmit, onCancel, submitLabel, isSubmitting, errorMessage, showDefaultToggle,
}: ProfileAddressFormProps) {
  const errorRef = useRef<HTMLDivElement>(null);
  const form = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: defaultValues ?? normalizeAddressDefaults(),
  });

  useEffect(() => {
    if (errorMessage && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [errorMessage]);

  const inputClass = cn(
    'border-border/60 bg-background/60 focus-visible:border-[var(--color-brand-primary)]',
    'focus-visible:ring-[var(--color-brand-primary)]/20'
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField control={form.control} name="fullName" render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Full Name</FormLabel>
              <FormControl><Input className={inputClass} disabled={isSubmitting} {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="phone" render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Phone</FormLabel>
              <FormControl><Input placeholder="+91 98765 43210" inputMode="tel" className={inputClass} disabled={isSubmitting} {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        <AddressFormFields
          control={form.control}
          setValue={form.setValue}
          disabled={isSubmitting}
          showGpsButton
        />

        <input type="hidden" {...form.register('country')} value="IN" />

        {showDefaultToggle && (
          <FormField control={form.control} name="isDefault" render={({ field }) => (
            <FormItem className="flex items-center gap-3 space-y-0 rounded-xl border border-border/40 bg-[var(--color-brand-primary)]/5 px-4 py-3">
              <FormControl>
                <Checkbox checked={Boolean(field.value)} onCheckedChange={field.onChange} disabled={isSubmitting} id="address-is-default" />
              </FormControl>
              <FormLabel htmlFor="address-is-default" className="cursor-pointer text-sm font-medium leading-none">
                Set as my default delivery address
              </FormLabel>
            </FormItem>
          )} />
        )}

        <div ref={errorRef}>
          <AuthErrorBanner error={errorMessage ?? null} title="Could not save address" />
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <AuthButtonMotion disabled={isSubmitting}>
            <Button type="submit" disabled={isSubmitting} className="bg-[var(--color-brand-primary)] text-white hover:bg-[var(--color-brand-primary-hover)]">
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : submitLabel}
            </Button>
          </AuthButtonMotion>
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting} className="border-border/60">
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}

// -- AddressFormModal - Dialog on desktop, Sheet on mobile -------------------

interface AddressFormModalProps {
  open: boolean;
  onClose: () => void;
  editingAddress: Address | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (values: AddressFormValues) => Promise<void>;
}

function AddressFormModal({ open, onClose, editingAddress, isSubmitting, errorMessage, onSubmit }: AddressFormModalProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const title = editingAddress ? 'Edit Address' : 'New Address';
  const description = editingAddress
    ? 'Update your delivery address details below.'
    : 'Enter the pincode first, or use your current location for auto-fill.';

  const formContent = (
    <ProfileAddressForm
      key={editingAddress?.id ?? 'new'}
      defaultValues={editingAddress ? normalizeAddressDefaults(editingAddress) : undefined}
      submitLabel={editingAddress ? 'Update address' : 'Save address'}
      showDefaultToggle={!editingAddress?.isDefault}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      onCancel={onClose}
      onSubmit={onSubmit}
    />
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden p-0" showCloseButton>
          <DialogHeader className="shrink-0 border-b border-border/40 px-6 pb-4 pt-6">
            <DialogTitle className="font-[family-name:var(--font-display)] text-xl font-semibold">{title}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-6 py-6 scrollbar-thin">{formContent}</div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden sm:max-w-lg">
        {/* px-6 pt-6 matches Dialog header padding */}
        <SheetHeader className="shrink-0 border-b border-border/40 px-6 pb-4 pt-6">
          <SheetTitle className="font-[family-name:var(--font-display)] text-xl font-semibold">
            {title}
          </SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">
            {description}
          </SheetDescription>
        </SheetHeader>
        {/* px-6 matches Dialog form content padding */}
        <div className="flex-1 overflow-y-auto px-6 py-6 scrollbar-thin">{formContent}</div>
      </SheetContent>
    </Sheet>
  );
}

// -- AddressCard --------------------------------------------------------------

function AddressCard({ address, onEdit, onDelete, onSetDefault, isBusy, isSettingDefault }: {
  address: Address; onEdit: () => void; onDelete: () => void;
  onSetDefault: () => void; isBusy: boolean; isSettingDefault: boolean;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: STORE_EASE }}
      className={cn(
        'group relative overflow-hidden rounded-2xl border transition-all duration-200',
        address.isDefault
          ? 'border-[var(--color-brand-primary)]/40 bg-gradient-to-br from-[var(--color-brand-primary)]/8 to-[var(--color-brand-secondary)]/5 shadow-[0_2px_16px_var(--color-brand-primary)/10]'
          : 'border-border/50 bg-card hover:border-border hover:shadow-sm'
      )}
    >
      {address.isDefault && <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-[var(--color-brand-primary)] to-[var(--color-brand-secondary)]" />}
      <div className="p-4 pl-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-[family-name:var(--font-display)] text-base font-semibold leading-tight">{address.fullName}</span>
              {address.isDefault && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-primary)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-brand-primary)]">
                  <Star className="h-2.5 w-2.5 fill-current" /> Default
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{address.phone}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={onEdit} disabled={isBusy} aria-label="Edit address"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={onDelete} disabled={isBusy} aria-label="Delete address"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary)]/70" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            {address.line1}{address.line2 ? `, ${address.line2}` : ''}{address.landmark ? ` (${address.landmark})` : ''}, {address.city}{address.district && address.district !== address.city ? `, ${address.district}` : ''}, {address.state} - {address.pincode}
          </p>
        </div>
        {!address.isDefault && (
          <button type="button" onClick={onSetDefault} disabled={isBusy}
            className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--color-brand-primary)] transition-opacity hover:opacity-70 disabled:opacity-40">
            {isSettingDefault ? <Loader2 className="h-3 w-3 animate-spin" /> : <Star className="h-3 w-3" />}
            Set as default
          </button>
        )}
      </div>
    </motion.div>
  );
}

// -- ProfileSkeleton ----------------------------------------------------------

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <Skeleton className="mb-4 h-4 w-28" />
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
        <div className="w-full shrink-0 lg:w-72">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-border/40 bg-card p-6">
            <Skeleton className="h-24 w-24 rounded-full" />
            <Skeleton className="h-6 w-36" /><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-28" />
          </div>
          <div className="mt-4 space-y-1">
            {[1,2,3].map((i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
          </div>
        </div>
        <div className="flex-1 space-y-5">
          <Skeleton className="h-8 w-40" />
          <div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
          <Skeleton className="h-10 w-full" /><Skeleton className="h-9 w-32" />
        </div>
      </div>
    </div>
  );
}

// -- ProfilePage --------------------------------------------------------------

export default function ProfilePage() {
  usePageMeta('My Account');
  const queryClient = useQueryClient();

  const { data: profile, isLoading: isProfileLoading, isError: isProfileError, error: profileError, refetch: refetchProfile } = useUserProfileQuery();
  const { data: addresses = [], isLoading: isAddressesLoading } = useAddressQuery(Boolean(profile));

  const updateProfileMutation    = useUpdateProfileMutation();
  const changePasswordMutation   = useChangePasswordMutation();
  const deleteAvatarMutation     = useDeleteAvatarMutation();
  const createAddressMutation    = useCreateAddressMutation();
  const updateAddressMutation    = useUpdateAddressMutation();
  const deleteAddressMutation    = useDeleteAddressMutation();
  const setDefaultAddressMutation = useSetDefaultAddressMutation();
  const sendOtpMutation          = useSendPhoneOtpMutation();
  const verifyOtpMutation        = useVerifyPhoneOtpMutation();

  const [activeTab, setActiveTab]               = useState<TabId>('profile');
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [confirmAvatarDeleteOpen, setConfirmAvatarDeleteOpen] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress]     = useState<Address | null>(null);
  const [addressToDeleteId, setAddressToDeleteId] = useState<string | null>(null);
  const [showCurrentPw, setShowCurrentPw]       = useState(false);
  const [showNewPw, setShowNewPw]               = useState(false);
  const [showConfirmPw, setShowConfirmPw]       = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', email: '', phone: '' },
  });
  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const watchedNewPassword = passwordForm.watch('newPassword');

  useEffect(() => {
    if (!profile) return;
    profileForm.reset({ name: profile.fullName, email: profile.email, phone: profile.phone ?? '' });
  }, [profile, profileForm]);

  useEffect(() => {
    return () => { if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current); };
  }, []);

  const avatarUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const signature = await userApi.getAvatarUploadSignature();
      const now = Math.floor(Date.now() / 1000);
      if (signature.expiresAt <= now + 30) throw new Error('Upload session expired. Please try again.');
      const formData = new FormData();
      formData.append('file', file); formData.append('api_key', signature.apiKey);
      formData.append('timestamp', String(signature.timestamp)); formData.append('signature', signature.signature);
      formData.append('folder', signature.folder); formData.append('transformation', signature.transformation);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body: formData });
      const data = (await res.json()) as CloudinaryUploadResponse;
      if (!res.ok || !data.secure_url || !data.public_id) throw new Error(data.error?.message ?? 'Upload failed');
      try {
        return await userApi.updateAvatar({ avatarUrl: data.secure_url, avatarPublicId: data.public_id });
      } catch {
        throw new Error('Upload completed but could not be saved. Please try again.');
      }
    },
  });

  const avatarUrl      = avatarPreviewUrl ?? profile?.avatarUrl ?? null;
  const avatarInitials = profile?.fullName ? getInitials(profile.fullName) : '';
  const memberSince    = profile?.createdAt ? formatMemberDate(profile.createdAt) : '';
  const isAvatarBusy   = avatarUploadMutation.isPending || deleteAvatarMutation.isPending;
  const isAddressBusy  = createAddressMutation.isPending || updateAddressMutation.isPending || deleteAddressMutation.isPending || setDefaultAddressMutation.isPending;
  const otpError       = sendOtpMutation.error ?? verifyOtpMutation.error;
  const otpErrorText   = otpError ? getAuthErrorText(otpError, verifyOtpMutation.error ? 'verifyPhoneOtp' : 'verifyPhoneSendOtp') : '';

  async function handleProfileSubmit(values: ProfileFormValues) {
    if (!profile) return;
    profileForm.clearErrors();
    const payload: UpdateProfilePayload = {};
    const trimmedName  = values.name?.trim();
    const trimmedEmail = values.email?.trim();
    const trimmedPhone = values.phone?.trim().replace(/\s+/g, '');
    const currentPhone = (profile.phone ?? '').replace(/\s+/g, '');
    if (trimmedName  && trimmedName  !== profile.fullName) payload.name  = trimmedName;
    // Google OAuth users (no password = Google-only account) cannot change email
    if (profile.hasPassword && trimmedEmail && trimmedEmail !== profile.email) {
      payload.email = trimmedEmail;
    }
    if (trimmedPhone && trimmedPhone !== currentPhone)     payload.phone = trimmedPhone;
    if (!Object.keys(payload).length) {
      toast.info('No changes detected', 'Update at least one field before saving.');
      return;
    }
    try {
      const updated = await updateProfileMutation.mutateAsync(payload);
      if (payload.email || payload.phone) {
        const title = payload.email ? 'Email updated' : 'Phone updated';
        const description = payload.email
          ? 'A verification link has been sent. Please sign in again.'
          : 'Please sign in again, then verify your new phone number.';
        toast.success(title, description);
        logoutTimerRef.current = setTimeout(() => authSessionService.clearSession('expired'), 1500);
        return;
      }
      toast.success('Profile updated');
      profileForm.reset({ name: updated.fullName, email: updated.email, phone: updated.phone ?? '' });
    } catch (error) {
      profileForm.setError('root', { message: getErrorMessage(error, 'Could not save profile changes.') });
    }
  }

  async function handlePasswordSubmit(values: PasswordFormValues) {
    passwordForm.clearErrors();
    try {
      await changePasswordMutation.mutateAsync({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      passwordForm.reset();
    } catch (error) {
      const code = getErrorCode(error);
      if (code === 'UNAUTHORIZED') { passwordForm.setError('currentPassword', { message: 'Incorrect current password' }); return; }
      passwordForm.setError('root', { message: getErrorMessage(error, 'Unable to change password.') });
    }
  }

  async function handleAvatarSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) { toast.error('Unsupported format', 'Upload a JPEG, PNG, WebP, or GIF.'); event.target.value = ''; return; }
    if (file.size > MAX_AVATAR_BYTES) { toast.error('File too large', 'Maximum avatar size is 5MB.'); event.target.value = ''; return; }
    const previewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(previewUrl);
    avatarUploadMutation.mutate(file, {
      onSuccess: async (updated) => {
        queryClient.setQueryData(queryKeys.users.profile(), updated);
        setAvatarPreviewUrl(null);
        toast.success('Photo updated');
        await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
      },
      onError: (error) => { setAvatarPreviewUrl(null); toast.error('Upload failed', getErrorMessage(error, 'Please try again.')); },
      onSettled: () => { URL.revokeObjectURL(previewUrl); event.target.value = ''; },
    });
  }

  async function handleDeleteAvatar() {
    if (!profile?.avatarUrl) return;
    try {
      await deleteAvatarMutation.mutateAsync();
      setConfirmAvatarDeleteOpen(false);
    }
    catch (error) { toast.error('Removal failed', getErrorMessage(error, 'Please try again.')); }
  }

  function openAddressModal(address?: Address) { setEditingAddress(address ?? null); setAddressModalOpen(true); }
  function closeAddressModal() { setAddressModalOpen(false); setTimeout(() => setEditingAddress(null), 300); }

  async function handleAddressSubmit(values: AddressFormValues) {
    const payload: CreateAddressPayload = {
      fullName:  values.fullName.trim(),
      phone:     values.phone.trim().replace(/\s+/g, ''),
      pincode:   values.pincode.trim(),
      state:     values.state,
      district:  values.district?.trim()  || undefined,
      city:      values.city.trim(),
      line1:     values.line1.trim(),
      line2:     values.line2?.trim()     || undefined,
      landmark:  values.landmark?.trim()  || undefined,
      country:   'IN',
      isDefault: values.isDefault ?? false,
    };
    try {
      if (editingAddress) {
        await updateAddressMutation.mutateAsync({ id: editingAddress.id, payload });
      } else {
        await createAddressMutation.mutateAsync(payload);
      }
      closeAddressModal();
    } catch {
      // Error rendered via errorMessage prop - modal stays open
    }
  }

  const handleAddressDeleteConfirm = useCallback((id: string) => {
    void deleteAddressMutation.mutateAsync(id);
  }, [deleteAddressMutation]);

  async function handleSetDefault(id: string) {
    try { await setDefaultAddressMutation.mutateAsync(id); }
    catch (error) { toast.error('Update failed', getErrorMessage(error, 'Could not update default address.')); }
  }

  if (isProfileLoading) return <ProfileSkeleton />;
  if (isProfileError || !profile) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-10 pb-10 text-center">
        <p className="mb-2 font-[family-name:var(--font-display)] text-2xl font-semibold">Unable to load profile</p>
        <p className="mb-6 text-sm text-muted-foreground">{getErrorMessage(profileError, 'Please refresh the page.')}</p>
        <Button onClick={() => void refetchProfile()}>Try again</Button>
      </div>
    );
  }

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-60"
        style={{ background: 'var(--color-background-atmosphere)' }}
        aria-hidden
      />

      <div className="mx-auto max-w-5xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <Link to={ROUTES.home} className="mb-4 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Shop
        </Link>

        {/*
          Two-column layout.

          Left sidebar:
          - lg:self-start = natural content height, does NOT stretch to match right panel
          - lg:sticky lg:top-[var(--header-height)] = sticks when scrolling
          - lg:max-h-[calc(100vh-var(--header-height))] = cap at viewport minus header
          - lg:overflow-y-auto lg:scrollbar-none = scrolls internally if tabs overflow, hidden scrollbar

          Right panel:
          - flex-1 min-w-0 = fills remaining width
          - lg:max-h-[calc(100vh-var(--header-height))] = same cap as sidebar
          - overflow-y-auto scrollbar-none = independently scrollable, hidden scrollbar

          This gives: sidebar at natural height + right panel capped at viewport height
          both scrolling independently with no visible scrollbars.
        */}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
          <aside
            className={cn(
              'w-full shrink-0',
              'lg:w-72 lg:sticky lg:self-start',
              'lg:top-[var(--header-height)]',
              'lg:max-h-[calc(100vh-var(--header-height))]',
              'lg:overflow-y-auto lg:scrollbar-none'
            )}
          >
            <motion.div
              initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: STORE_EASE }}
              className="relative overflow-hidden rounded-2xl border border-[var(--color-brand-primary)]/20 bg-card p-6 shadow-[var(--shadow-md)]"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-40"
                style={{ background: 'radial-gradient(ellipse at top left, oklch(0.5 0.16 354 / 0.12), transparent 60%)' }}
                aria-hidden
              />
              <div className="relative flex flex-col items-center gap-4 text-center">
                <div className="group relative">
                  <div className={cn(
                    'h-24 w-24 overflow-hidden rounded-full border-2 shadow-md transition-all',
                    'border-[var(--color-brand-primary)]/30',
                    'ring-4 ring-[var(--color-brand-primary)]/10 group-hover:ring-[var(--color-brand-primary)]/25'
                  )}>
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="Your photo" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--color-brand-primary)]/20 to-[var(--color-brand-secondary)]/20 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-brand-primary)]">
                        {avatarInitials || '?'}
                      </div>
                    )}
                  </div>
                  <label htmlFor="avatar-upload" className={cn('absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/0 transition-all duration-200 group-hover:bg-black/38', isAvatarBusy && 'pointer-events-none')} aria-label="Change photo">
                    {avatarUploadMutation.isPending
                      ? <Loader2 className="h-5 w-5 animate-spin text-white opacity-0 transition-opacity group-hover:opacity-100" />
                      : <Camera className="h-5 w-5 text-white opacity-0 transition-opacity group-hover:opacity-100" />}
                  </label>
                  <input ref={avatarInputRef} id="avatar-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => void handleAvatarSelection(e)} disabled={isAvatarBusy} />
                </div>

                <div className="w-full min-w-0">
                  <p className="truncate font-[family-name:var(--font-display)] text-xl font-semibold leading-tight">{profile.fullName}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{profile.email}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground/70">Member since {memberSince}</p>
                </div>

                <div className="flex flex-wrap justify-center gap-1.5">
                  {[
                    { label: 'Email', verified: profile.isEmailVerified },
                    { label: 'Phone', verified: profile.isPhoneVerified },
                  ].map(({ label, verified }) => (
                    <span key={label} className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                      verified ? 'bg-[var(--color-state-success-subtle)] text-[var(--color-state-success)]' : 'border border-border/60 text-muted-foreground'
                    )}>
                      {verified && <CheckCircle2 className="h-2.5 w-2.5" />}
                      {label} {verified ? 'verified' : 'unverified'}
                    </span>
                  ))}
                </div>

                {profile.avatarUrl && (
                  <button type="button" onClick={() => setConfirmAvatarDeleteOpen(true)} disabled={isAvatarBusy}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground/70 transition-colors hover:text-destructive disabled:opacity-50">
                    {deleteAvatarMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                    Remove photo
                  </button>
                )}
              </div>
            </motion.div>

            <nav className="mt-4 space-y-0.5" aria-label="Profile sections">
              {TABS.map((tab) => (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-150',
                    activeTab === tab.id
                      ? 'bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)]'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <span className={cn('transition-colors', activeTab === tab.id ? 'text-[var(--color-brand-primary)]' : 'text-muted-foreground')}>
                    {tab.icon}
                  </span>
                  {tab.label}
                  <ChevronRight className={cn('ml-auto h-3.5 w-3.5 transition-all', activeTab === tab.id ? 'text-[var(--color-brand-primary)]' : 'text-muted-foreground/30')} />
                </button>
              ))}
            </nav>
          </aside>

          {/* Right panel: scrollable within viewport height, scrollbar hidden.
              overflow-x: hidden stops the AuthButtonMotion scale(1.02) animation
              from triggering a horizontal scrollbar (overflow-y: auto automatically
              enables overflow-x: auto per CSS spec). */}
          <main className="min-w-0 flex-1 overflow-x-hidden pb-16 lg:max-h-[calc(100vh-var(--header-height))] lg:overflow-y-auto lg:scrollbar-none">
            <AnimatePresence mode="wait">

              {activeTab === 'profile' && (
                <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="space-y-8">
                  <div>
                    <SectionLabel className="mb-3">Personal info</SectionLabel>
                    <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold leading-tight">Edit Profile</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Update your name, email address, or phone number.</p>
                  </div>
                  <Form {...profileForm}>
                    <form onSubmit={profileForm.handleSubmit(handleProfileSubmit)} className="space-y-5">
                      <div className="grid gap-5 sm:grid-cols-2">
                        <FormField control={profileForm.control} name="name" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Full Name</FormLabel>
                            <FormControl><Input placeholder="Your name" className="border-border/60 bg-background/60 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={profileForm.control} name="email" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                              Email Address
                            </FormLabel>
                            {/* Google OAuth users: email managed by Google, not editable here */}
                            {!profile.hasPassword ? (
                              <div className="flex items-center gap-2 rounded-xl border border-border/40 bg-muted/40 px-3 py-2.5">
                                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                                  {field.value}
                                </span>
                                <span className="shrink-0 rounded-full bg-[var(--color-brand-secondary)]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-brand-secondary)]">
                                  Google
                                </span>
                              </div>
                            ) : (
                              <FormControl>
                                <Input
                                  type="email"
                                  placeholder="hello@example.com"
                                  className="border-border/60 bg-background/60 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20"
                                  {...field}
                                />
                              </FormControl>
                            )}
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={profileForm.control} name="phone" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Phone Number</FormLabel>
                          <FormControl><Input placeholder="+91 98765 43210" inputMode="tel" className="border-border/60 bg-background/60 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <AuthErrorBanner error={profileForm.formState.errors.root?.message ?? null} title="Could not save changes" />
                      <AuthButtonMotion disabled={updateProfileMutation.isPending}>
                        <Button type="submit" disabled={updateProfileMutation.isPending} className="bg-[var(--color-brand-primary)] text-white hover:bg-[var(--color-brand-primary-hover)]">
                          {updateProfileMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Save changes'}
                        </Button>
                      </AuthButtonMotion>
                    </form>
                  </Form>
                  {profile.hasPassword && (
                    <div className="rounded-xl border border-[var(--color-brand-secondary)]/30 bg-[var(--color-brand-secondary)]/8 p-4">
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">Changing your email</strong>{' '}
                        requires re-verification and signs you out of all sessions.
                      </p>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div key="security" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="space-y-8">
                  <div>
                    <SectionLabel className="mb-3">Account security</SectionLabel>
                    <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold leading-tight">Security</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Manage your password and phone verification.</p>
                  </div>

                  <section>
                    <div className="mb-4 flex items-center gap-2">
                      <Lock className="h-4 w-4 text-[var(--color-brand-primary)]" />
                      <SectionLabel>Password</SectionLabel>
                    </div>
                    {profile.hasPassword ? (
                      <Form {...passwordForm}>
                        <form onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)} className="space-y-5">
                          <FormField control={passwordForm.control} name="currentPassword" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Current Password</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input type={showCurrentPw ? 'text' : 'password'} autoComplete="current-password" className="border-border/60 bg-background/60 pr-10 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20" {...field} />
                                  <button type="button" onClick={() => setShowCurrentPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showCurrentPw ? 'Hide' : 'Show'}>
                                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <div className="grid gap-5 sm:grid-cols-2">
                            <FormField control={passwordForm.control} name="newPassword" render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">New Password</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Input type={showNewPw ? 'text' : 'password'} autoComplete="new-password" className="border-border/60 bg-background/60 pr-10 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20" {...field} />
                                    <button type="button" onClick={() => setShowNewPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showNewPw ? 'Hide' : 'Show'}>
                                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={passwordForm.control} name="confirmPassword" render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Confirm Password</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Input type={showConfirmPw ? 'text' : 'password'} autoComplete="new-password" className="border-border/60 bg-background/60 pr-10 focus-visible:border-[var(--color-brand-primary)] focus-visible:ring-[var(--color-brand-primary)]/20" {...field} />
                                    <button type="button" onClick={() => setShowConfirmPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showConfirmPw ? 'Hide' : 'Show'}>
                                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </div>
                          {watchedNewPassword && <PasswordStrengthMeter password={watchedNewPassword} />}
                          <AuthErrorBanner error={passwordForm.formState.errors.root?.message ?? null} title="Could not update password" />
                          <AuthButtonMotion disabled={changePasswordMutation.isPending}>
                            <Button type="submit" disabled={changePasswordMutation.isPending} className="bg-[var(--color-brand-primary)] text-white hover:bg-[var(--color-brand-primary-hover)]">
                              {changePasswordMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : 'Update password'}
                            </Button>
                          </AuthButtonMotion>
                        </form>
                      </Form>
                    ) : (
                      <div className="rounded-xl border border-border/40 bg-card p-4">
                        <p className="text-sm text-muted-foreground">Your account uses Google Sign-In. No password is set.</p>
                      </div>
                    )}
                  </section>

                  <Separator className="opacity-50" />

                  <section>
                    <div className="mb-4 flex items-center gap-2">
                      <Phone className="h-4 w-4 text-[var(--color-brand-primary)]" />
                      <SectionLabel>Phone Verification</SectionLabel>
                    </div>
                    {!profile.phone ? (
                      <div className="rounded-xl border border-border/40 bg-card p-4">
                        <p className="text-sm text-muted-foreground">Add a phone number in the Profile tab to enable verification.</p>
                      </div>
                    ) : profile.isPhoneVerified ? (
                      <div className="flex items-center gap-3 rounded-xl border border-[var(--color-state-success)]/30 bg-[var(--color-state-success-subtle)] p-4">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--color-state-success)]" />
                        <div>
                          <p className="text-sm font-medium">Phone verified</p>
                          <p className="text-xs text-muted-foreground">{profile.phone}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border/40 bg-card p-4">
                        <p className="mb-4 text-sm text-muted-foreground">Verify <strong className="text-foreground">{profile.phone}</strong> to enable phone-based login.</p>
                        <PhoneOtpForm
                          defaultPhone={profile.phone} disablePhoneEdit
                          isSending={sendOtpMutation.isPending} isVerifying={verifyOtpMutation.isPending}
                          onSendOtp={async (phone) => { await sendOtpMutation.mutateAsync(phone); toast.success('OTP sent', 'Check your phone for the 6-digit code.'); }}
                          onResendOtp={async (phone) => { await sendOtpMutation.mutateAsync(phone); toast.success('OTP resent'); }}
                          onVerifyOtp={async (payload) => {
                            await verifyOtpMutation.mutateAsync(payload);
                            toast.success('Phone verified!');
                            await queryClient.invalidateQueries({ queryKey: queryKeys.users.profile() });
                          }}
                        />
                        <AuthErrorBanner error={otpErrorText || null} title="Verification failed" />
                      </div>
                    )}
                  </section>
                </motion.div>
              )}

              {activeTab === 'addresses' && (
                <motion.div key="addresses" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="space-y-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <SectionLabel className="mb-3">Saved locations</SectionLabel>
                      <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold leading-tight">Delivery Addresses</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {addresses.length > 0 ? `${addresses.length} of 10 saved` : 'No addresses saved yet.'}
                      </p>
                    </div>
                    <Button type="button" size="sm" onClick={() => openAddressModal()} disabled={isAddressBusy || addresses.length >= 10}
                      className="shrink-0 bg-[var(--color-brand-primary)] text-white hover:bg-[var(--color-brand-primary-hover)]">
                      + Add address
                    </Button>
                  </div>
                  {addresses.length >= 10 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      You have reached the maximum of 10 saved addresses.
                    </p>
                  )}

                  {isAddressesLoading ? (
                    <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
                  ) : addresses.length === 0 ? (
                    <EmptyState
                      icon={<MapPin className="h-6 w-6" />}
                      title="No addresses yet"
                      description="Add your first delivery address to speed up checkout."
                      actionLabel="Add first address"
                      onAction={() => openAddressModal()}
                    />
                  ) : (
                    <AnimatePresence>
                      <div className="space-y-3">
                        {addresses.map((address) => (
                          <AddressCard
                            key={address.id} address={address}
                            onEdit={() => openAddressModal(address)}
                            onDelete={() => setAddressToDeleteId(address.id)}
                            onSetDefault={() => void handleSetDefault(address.id)}
                            isBusy={isAddressBusy}
                            isSettingDefault={setDefaultAddressMutation.isPending}
                          />
                        ))}
                      </div>
                    </AnimatePresence>
                  )}

                  <p className="text-xs text-muted-foreground">
                    You can save up to 10 addresses. Active orders retain their delivery address snapshot independently.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>
      </div>

      <AddressFormModal
        open={addressModalOpen}
        onClose={closeAddressModal}
        editingAddress={editingAddress}
        isSubmitting={editingAddress ? updateAddressMutation.isPending : createAddressMutation.isPending}
        errorMessage={
          editingAddress
            ? updateAddressMutation.error ? getErrorMessage(updateAddressMutation.error, 'Unable to update address.') : null
            : createAddressMutation.error ? getErrorMessage(createAddressMutation.error, 'Unable to save address.') : null
        }
        onSubmit={handleAddressSubmit}
      />

      <AlertDialog open={confirmAvatarDeleteOpen} onOpenChange={setConfirmAvatarDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-[family-name:var(--font-display)] text-xl">
              Remove your profile photo?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes your current avatar from your profile. You can upload a new one at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteAvatarMutation.isPending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteAvatarMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteAvatar();
              }}
            >
              {deleteAvatarMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                'Remove photo'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(addressToDeleteId)} onOpenChange={(open) => { if (!open) setAddressToDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-[family-name:var(--font-display)] text-xl">Delete this address?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone. Orders that used this address retain their own copy.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { const id = addressToDeleteId; setAddressToDeleteId(null); if (id) handleAddressDeleteConfirm(id); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
