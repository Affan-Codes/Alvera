import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";

const requestPasswordResetSchema = z.object({
  email: z.email("Valid email is required"),
});

type RequestPasswordResetSchema = z.infer<typeof requestPasswordResetSchema>;

interface RequestPasswordResetFormProps {
  onSubmit: (payload: { email: string }) => Promise<void>;
  isPending?: boolean;
}

export function RequestPasswordResetForm({
  onSubmit,
  isPending,
}: RequestPasswordResetFormProps) {
  const form = useForm<RequestPasswordResetSchema>({
    resolver: zodResolver(requestPasswordResetSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      email: "",
    },
  });

  return (
    <Form {...form}>
      <form
        className="space-y-5"
        onSubmit={form.handleSubmit(async (values) => {
          await onSubmit(values);
          form.reset();
        })}
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="you@aayshacollections.com"
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                We'll email you a reset link if we find your account.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <AuthButtonMotion disabled={isPending} className="w-full">
          <Button className="h-11 w-full" type="submit" disabled={isPending}>
            {isPending ? "Sending..." : "Send reset link"}
          </Button>
        </AuthButtonMotion>
      </form>
    </Form>
  );
}
