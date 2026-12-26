import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { toApiError } from "../../api/errors";
import { request } from "../../api/request";
import type { AuthContextValue } from "../../auth/context";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { sendCode } from "./PhoneStep";
import type { SentCode } from "./SignInPage";

const schema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6 digits from the SMS."),
});

export function CodeStep({
  sent,
  onResent,
  signIn,
  onNewPhone,
  onChangeNumber,
}: {
  sent: SentCode;
  onResent: (sent: SentCode) => void;
  signIn: AuthContextValue["signIn"];
  /** The code is right but the phone has no account yet. */
  onNewPhone: (code: string) => void;
  onChangeNumber: () => void;
}) {
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ code }) => {
    try {
      await signIn(() => request("post", "/auth/otp/verify/", { body: { phone: sent.phone, code } }));
    } catch (error) {
      if (toApiError(error).fields["role"]) onNewPhone(code);
      else showApiError(error, setError, ["code"]);
    }
  });

  const resend = async () => {
    try {
      onResent(await sendCode(sent.phone));
      reset();
    } catch (error) {
      setError("root", { message: toApiError(error).message });
    }
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <h1 className="text-2xl font-bold">Enter your code</h1>
      <p role="status">Code sent to {sent.phone}.</p>
      {sent.debugCode && (
        <Alert tone="warning">
          Development server: your code is <strong className="tabular-nums">{sent.debugCode}</strong>
        </Alert>
      )}
      <TextField
        label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        error={errors.code?.message}
        {...register("code")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <Button type="submit" busyLabel={isSubmitting && "Checking…"}>
        Continue
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="quiet" onClick={onChangeNumber}>
          Change number
        </Button>
        <Button variant="quiet" onClick={() => void resend()}>
          Send a new code
        </Button>
      </div>
    </form>
  );
}
