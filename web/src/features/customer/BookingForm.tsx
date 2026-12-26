import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";

import { toApiError } from "../../api/errors";
import { useApiMutation } from "../../api/hooks";
import { request } from "../../api/request";
import type { CustomerProfile, Service, Zone } from "../../api/types";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { SelectField, TextAreaField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { formatPaisa } from "../../lib/money";
import { nepalDateTime, requiredChoice, requiredText } from "../../lib/schemas";
import { formatDuration, isoToKathmanduInput } from "../../lib/time";

const DURATION_STEP = 30;
const MAX_DURATION = 720;

const schema = z.object({
  duration_minutes: z.coerce.number<string>(),
  starts_at: nepalDateTime,
  zone: requiredChoice("Choose an area."),
  address: requiredText(255, "Enter the address."),
  notes: z.string().trim().max(1000, "Use at most 1000 characters."),
});

function durationOptions(minimum: number) {
  const first = Math.max(DURATION_STEP, Math.ceil(minimum / DURATION_STEP) * DURATION_STEP);
  const count = Math.max(1, (MAX_DURATION - first) / DURATION_STEP + 1);
  return Array.from({ length: count }, (_, index) => {
    const value = first + index * DURATION_STEP;
    return { value, label: formatDuration(value) };
  });
}

/** The price always comes from the server, never from the hourly rate. */
function useQuote(service: number, duration: number) {
  return useQuery({
    queryKey: ["/bookings/quote/", service, duration],
    queryFn: ({ signal }) =>
      request("post", "/bookings/quote/", { body: { service, duration_minutes: duration } }, signal),
  });
}

function QuoteLine({ quote }: { quote: ReturnType<typeof useQuote> }) {
  if (quote.isError) {
    return (
      <Alert tone="danger">
        {quote.error.message}{" "}
        <Button variant="quiet" onClick={() => void quote.refetch()}>
          Try again
        </Button>
      </Alert>
    );
  }
  return (
    <p role="status" className="flex min-h-10 items-baseline justify-between gap-4 border-t-2 border-dashed border-line pt-3">
      <span className="font-semibold">Total price</span>
      <span className="text-2xl font-bold tabular-nums">
        {quote.data ? formatPaisa(quote.data.price_paisa) : "Getting price…"}
      </span>
    </p>
  );
}

export function BookingForm({
  service,
  zones,
  saved,
}: {
  service: Service;
  zones: Zone[];
  saved: CustomerProfile;
}) {
  const navigate = useNavigate();
  // One key for as long as this form is open. If an answer got lost and the details were
  // then changed, the server refuses the reused key instead of quietly booking twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const create = useApiMutation("post", "/bookings/");
  const durations = durationOptions(service.min_duration_minutes ?? DURATION_STEP);
  const hasSavedZone = zones.some((zone) => zone.id === saved.default_zone);
  const { register, handleSubmit, setError, control, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      duration_minutes: String(durations[0]?.value ?? DURATION_STEP),
      starts_at: "",
      zone: hasSavedZone ? String(saved.default_zone) : "",
      address: saved.default_address ?? "",
      notes: "",
    },
  });
  const { errors, isSubmitting } = formState;
  // The earlier request went through, so point to where it is.
  const [isAlreadySent, setIsAlreadySent] = useState(false);
  const quote = useQuote(service.id, Number(useWatch({ control, name: "duration_minutes" })));

  const submit = handleSubmit(async (values) => {
    const body = { service: service.id, ...values };
    try {
      const booking = await create.mutateAsync({ body, headers: { "Idempotency-Key": idempotencyKey } });
      await navigate(`/customer/bookings/${booking.id}`, { replace: true });
    } catch (error) {
      setIsAlreadySent(toApiError(error).code === "idempotency_key_reused");
      showApiError(error, setError, ["duration_minutes", "starts_at", "zone", "address", "notes"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-5">
      <SelectField
        label="How long"
        options={durations}
        error={errors.duration_minutes?.message}
        {...register("duration_minutes")}
      />
      <TextField
        label="Start"
        hint="Nepal time."
        type="datetime-local"
        min={isoToKathmanduInput(new Date().toISOString())}
        error={errors.starts_at?.message}
        {...register("starts_at")}
      />
      <SelectField
        label="Area"
        placeholder="Choose an area"
        options={zones.map((zone) => ({ value: zone.id, label: zone.name }))}
        error={errors.zone?.message}
        {...register("zone")}
      />
      <TextField
        label="Address"
        hint="House, street and a landmark."
        autoComplete="street-address"
        error={errors.address?.message}
        {...register("address")}
      />
      <TextAreaField
        label="Notes for the student"
        required={false}
        error={errors.notes?.message}
        {...register("notes")}
      />
      <QuoteLine quote={quote} />
      {errors.root && (
        <Alert tone="danger">
          {errors.root.message}{" "}
          {isAlreadySent && (
            <Link to="/customer/bookings" className="inline-flex min-h-12 items-center underline underline-offset-4">
              See your bookings
            </Link>
          )}
        </Alert>
      )}
      <Button type="submit" disabled={!quote.data} busyLabel={isSubmitting && "Sending request…"}>
        Request booking
      </Button>
    </form>
  );
}
