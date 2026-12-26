import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { request } from "../../api/request";
import type { SelfServiceRole } from "../../api/types";
import type { AuthContextValue } from "../../auth/context";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { ChoiceGroup, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";

const ROLES = ["customer", "student", "business"] as const satisfies readonly SelfServiceRole[];

const schema = z.object({
  role: z.enum(ROLES, "Choose an account type."),
  full_name: z.string().trim().min(1, "Enter your full name.").max(120, "Use at most 120 characters."),
});

const ROLE_OPTIONS: { value: SelfServiceRole; label: string }[] = [
  { value: "customer", label: "I need help with something" },
  { value: "student", label: "I am a student looking for work" },
  { value: "business", label: "I hire for a business" },
];

/** First sign-in only. The same code is sent again with the account details. */
export function AccountStep({
  phone,
  code,
  signIn,
  onStartOver,
}: {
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

  const submit = handleSubmit(async (account) => {
    try {
      await signIn(() => request("post", "/auth/otp/verify/", { body: { phone, code, ...account } }));
    } catch (error) {
      showApiError(error, setError, ["role", "full_name"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p>{phone} is new here. Two more details and you are in.</p>
      <ChoiceGroup
        legend="What brings you here?"
        type="radio"
        options={ROLE_OPTIONS}
        error={errors.role?.message}
        inputProps={register("role")}
      />
      <TextField
        label="Full name"
        hint="As written on your ID."
        autoComplete="name"
        error={errors.full_name?.message}
        {...register("full_name")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <Button type="submit" busyLabel={isSubmitting && "Creating account…"}>
        Create account
      </Button>
      <Button variant="quiet" onClick={onStartOver}>
        Start again with a new code
      </Button>
    </form>
  );
}
