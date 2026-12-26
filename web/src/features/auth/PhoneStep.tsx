import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { request } from "../../api/request";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import type { SentCode } from "./SignInPage";

const schema = z.object({
  phone: z.string().trim().min(1, "Enter your mobile number.").max(20, "That number is too long."),
});

export async function sendCode(phone: string): Promise<SentCode> {
  const { debug_code: debugCode } = await request("post", "/auth/otp/request/", { body: { phone } });
  return { phone, debugCode };
}

export function PhoneStep({
  title,
  defaultPhone,
  onSent,
}: {
  title: string;
  defaultPhone: string;
  onSent: (sent: SentCode) => void;
}) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { phone: defaultPhone },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ phone }) => {
    try {
      onSent(await sendCode(phone));
    } catch (error) {
      showApiError(error, setError, ["phone"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div>
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-1 text-ink-muted">New here? The same form creates your account.</p>
      </div>
      <TextField
        label="Mobile number"
        hint="A Nepali number, for example 9841234567. We send a 6-digit code by SMS. There is no password."
        type="tel"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register("phone")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <Button type="submit" busyLabel={isSubmitting && "Sending code…"}>
        Send code
      </Button>
    </form>
  );
}
