import { useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/utils/constants";
import { GoogleIcon } from "@/components/common/GoogleIcon";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";
import { AuthDivider } from "@/components/auth/AuthDivider";

const loginSchema = z.object({
  email: z.email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginSchema = z.infer<typeof loginSchema>;

interface LoginFormProps {
  onSubmit: (data: LoginSchema) => Promise<void>;
  onGoogle: () => Promise<void>;
  isPending?: boolean;
}

export function LoginForm({ onSubmit, onGoogle, isPending }: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isOAuthPending, setIsOAuthPending] = useState(false);
  const form = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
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
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Your password"
                    autoComplete="current-password"
                    className="pr-10"
                    {...field}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <AuthButtonMotion disabled={isPending} className="w-full">
          <Button type="submit" className="h-11 w-full" disabled={isPending}>
            {isPending ? "Signing in..." : "Sign In"}
          </Button>
        </AuthButtonMotion>

        <AuthDivider />

        <AuthButtonMotion disabled={isPending || isOAuthPending} className="w-full">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            disabled={isPending || isOAuthPending}
            onClick={() => {
              setIsOAuthPending(true);
              void onGoogle();
            }}
          >
            {isOAuthPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Connecting...
              </>
            ) : (
              <>
                <GoogleIcon className="h-4 w-4" />
                Continue with Google
              </>
            )}
          </Button>
        </AuthButtonMotion>

        <p className="pt-1 text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link className="text-foreground underline underline-offset-4" to={ROUTES.register}>
            Create one
          </Link>
        </p>
      </form>
    </Form>
  );
}
