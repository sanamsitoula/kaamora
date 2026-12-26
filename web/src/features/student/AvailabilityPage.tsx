import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Availability } from "../../api/types";
import { Alert, ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { SelectField, TextField } from "../../components/fields";
import { Page, Section } from "../../components/layout";
import { Empty, QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";
import { formatClock, WEEKDAYS } from "../../lib/time";

const schema = z
  .object({
    weekday: z.coerce.number<string>(),
    start_time: z.string().min(1, "Choose a start time."),
    end_time: z.string().min(1, "Choose an end time."),
  })
  .refine((slot) => slot.end_time > slot.start_time, {
    path: ["end_time"],
    error: "Must be after the start time.",
  });

function AddSlotForm() {
  const add = useApiMutation("post", "/profiles/student/availability/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { weekday: "0", start_time: "", end_time: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await add.mutateAsync({ body });
    } catch (error) {
      showApiError(error, setError, ["weekday", "start_time", "end_time"]);
    }
  });
  return (
    <form noValidate onSubmit={submit} className="grid items-start gap-4 sm:grid-cols-3">
      <SelectField
        label="Day"
        options={WEEKDAYS.map((label, value) => ({ value, label }))}
        error={errors.weekday?.message}
        {...register("weekday")}
      />
      <TextField label="From" type="time" error={errors.start_time?.message} {...register("start_time")} />
      <TextField label="Until" type="time" error={errors.end_time?.message} {...register("end_time")} />
      <div className="grid justify-items-start gap-3 sm:col-span-3">
        {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
        <Button type="submit" busyLabel={isSubmitting && "Adding…"}>
          Add free time
        </Button>
      </div>
    </form>
  );
}

function SlotList({ slots }: { slots: readonly Availability[] }) {
  const remove = useApiMutation("delete", "/profiles/student/availability/{id}/");
  const days = WEEKDAYS.map((name, weekday) => ({
    name,
    slots: slots
      .filter((slot) => slot.weekday === weekday)
      .toSorted((a, b) => a.start_time.localeCompare(b.start_time)),
  })).filter((day) => day.slots.length > 0);

  return (
    <>
      <ErrorAlert error={remove.error} />
      <ul className="divide-y divide-line border-y border-line">
        {days.map((day) => (
          <li key={day.name} className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr]">
            <h3 className="pt-2 font-bold">{day.name}</h3>
            <ul>
              {day.slots.map((slot) => {
                const time = `${formatClock(slot.start_time)} to ${formatClock(slot.end_time)}`;
                return (
                  <li key={slot.id} className="flex items-center justify-between gap-3">
                    <span className="tabular-nums">{time}</span>
                    <Button
                      variant="quiet"
                      aria-label={`Remove ${day.name} ${time}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate({ path: { id: slot.id } })}
                    >
                      Remove
                    </Button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AvailabilityPage() {
  const query = useApi("/profiles/student/availability/");
  return (
    <Page title="Availability" intro="The weekly hours you can work, in Nepal time. Offers are matched to these.">
      <Section title="Add free time">
        <AddSlotForm />
      </Section>
      <Section title="Your week">
        <QueryView query={query}>
          {(slots) =>
            slots.length === 0 ? (
              <Empty title="No free time added yet">Add at least one slot to be matched with gigs.</Empty>
            ) : (
              <SlotList slots={slots} />
            )
          }
        </QueryView>
      </Section>
    </Page>
  );
}
