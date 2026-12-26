import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Navigate, useLocation } from "react-router";
import { z } from "zod";

import { request } from "../../api/request";
import { useAuth } from "../../auth/context";
import { Alert } from "../../components/Alert";
import { BrandMark } from "../../components/Brand";
import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { useDocumentTitle } from "../../components/layout";
import { showApiError } from "../../lib/forms";

const schema = z.object({
  phone: z.string().trim().min(1, "Enter your mobile number.").max(20, "That number is too long."),
  password: z.string().min(1, "Enter your password.").max(128, "That password is too long."),
});

function returnPath(state: unknown): string {
  if (typeof state !== "object" || state === null || !("from" in state)) return "/";
  // "//host" would leave the site.
  return typeof state.from === "string" && /^\/(?!\/)/.test(state.from) ? state.from : "/";
}

export function SignInPage() {
  const { state, signIn } = useAuth();
  const location = useLocation();
  useDocumentTitle("Sign in");
  const { register, handleSubmit, setError, resetField, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  if (state.status === "authenticated") return <Navigate to={returnPath(location.state)} replace />;

  const submit = handleSubmit(async (body) => {
    try {
      await signIn(() => request("post", "/auth/staff/login/", { body }));
    } catch (error) {
      resetField("password");
      showApiError(error, setError, ["phone", "password"]);
    }
  });

  return (
    <main className="grid min-h-dvh md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="flex flex-col justify-between gap-8 bg-marigold px-4 py-6 text-on-marigold md:p-12">
        <p className="flex items-center gap-2 text-xl font-bold">
          <BrandMark isOnMarigold />
          <span translate="no">KaamSathi</span>
        </p>
        <h1 className="text-4xl leading-none font-extrabold tracking-tight md:text-7xl">Operations sign-in</h1>
      </div>
      <form noValidate onSubmit={submit} className="mx-auto grid w-full max-w-md content-start gap-4 px-4 py-10 md:content-center">
        <TextField
          label="Mobile number"
          type="tel"
          autoComplete="username"
          error={errors.phone?.message}
          {...register("phone")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
        <Button type="submit" busyLabel={isSubmitting && "Signing in…"}>
          Sign in
        </Button>
      </form>
    </main>
  );
}
