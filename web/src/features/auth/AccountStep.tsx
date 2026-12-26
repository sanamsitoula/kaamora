import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useLocation } from "react-router";
import { z } from "zod";

import { request } from "../../api/request";
import type { SelfServiceRole } from "../../api/types";
import type { AuthContextValue } from "../../auth/context";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";

const schema = z.object({
  full_name: z.string().trim().min(1, "Enter your full name.").max(120, "Use at most 120 characters."),
});

/** First sign-in only. The same code is sent again with the account details. */
export function AccountStep({
  role,
  phone,
  code,
  signIn,
  onStartOver,
}: {
  role: SelfServiceRole;
  phone: string;
  code: string;
  signIn: AuthContextValue["signIn"];
  onStartOver: () => void;
}) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "" },
  });
  const { errors, isSubmitting } = formState;
  const from: unknown = useLocation().state;

  const submit = handleSubmit(async (account) => {
    try {
      await signIn(() => request("post", "/auth/otp/verify/", { body: { phone, code, role, ...account } }));
    } catch (error) {
      showApiError(error, setError, ["full_name"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <h1 className="text-2xl font-bold">Create your {role} account</h1>
      <p>
        {phone} is new here. The account type cannot be changed later, so if you are not a {role},{" "}
        <Link to="/sign-in" state={from} className="underline underline-offset-4">
          choose another type
        </Link>{" "}
        first.
      </p>
      <TextField
        label="Full name"
        hint="As written on your ID."
        autoComplete="name"
        error={errors.full_name?.message}
        {...register("full_name")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <p className="text-sm text-ink-muted">
        Read our{" "}
        <Link to="/terms" target="_blank" className="underline underline-offset-4">
          terms of use
        </Link>{" "}
        and{" "}
        <Link to="/privacy" target="_blank" className="underline underline-offset-4">
          how we use your information
        </Link>
        . Both open in a new tab.
      </p>
      <Button type="submit" busyLabel={isSubmitting && "Creating account…"}>
        Create account
      </Button>
      <Button variant="quiet" onClick={onStartOver}>
        Start again with a new code
      </Button>
    </form>
  );
}
