import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Category, StudentProfile, Zone } from "../../api/types";
import { ChoiceGroup, TextAreaField, TextField } from "../../components/fields";
import { SaveRow } from "../../components/SaveRow";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";

/** A group with a single box arrives as its value or `false`, not as an array. */
const ids = z
  .union([z.array(z.string()), z.string(), z.literal(false)])
  .transform((value) => (value === false ? [] : [value].flat().map(Number)));

const schema = z.object({
  date_of_birth: z.string().transform((value) => value || null),
  college: z.string().trim().max(150, "Use at most 150 characters."),
  bio: z.string().trim().max(600, "Use at most 600 characters."),
  skills: ids,
  zones: ids,
});

const toOptions = (items: (Category | Zone)[]) =>
  items.map(({ id, name }) => ({ value: id, label: name }));

function EditForm({
  profile,
  categories,
  zones,
}: {
  profile: StudentProfile;
  categories: Category[];
  zones: Zone[];
}) {
  const save = useApiMutation("patch", "/profiles/student/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      date_of_birth: profile.date_of_birth ?? "",
      college: profile.college ?? "",
      bio: profile.bio ?? "",
      skills: (profile.skills ?? []).map(String),
      zones: (profile.zones ?? []).map(String),
    },
  });
  const { errors, isSubmitting } = formState;
  const isLocked =
    profile.verification_status === "pending" || profile.verification_status === "approved";
  const lockedHint = isLocked ? "Locked during and after verification." : undefined;

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ body: values });
    } catch (error) {
      showApiError(error, setError, ["date_of_birth", "college", "bio", "skills", "zones"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      {/* readOnly, not disabled: a disabled input drops out of the submitted values. */}
      <TextField
        label="Date of birth"
        type="date"
        autoComplete="bday"
        readOnly={isLocked}
        hint={lockedHint}
        error={errors.date_of_birth?.message}
        {...register("date_of_birth")}
      />
      <TextField
        label="College"
        readOnly={isLocked}
        hint={lockedHint}
        error={errors.college?.message}
        {...register("college")}
      />
      <TextAreaField
        label="About you"
        required={false}
        hint="What you are good at, in a sentence or two."
        error={errors.bio?.message}
        {...register("bio")}
      />
      <ChoiceGroup
        legend="Work you can do"
        type="checkbox"
        options={toOptions(categories)}
        error={errors.skills?.message}
        inputProps={register("skills")}
      />
      <ChoiceGroup
        legend="Areas you can reach"
        type="checkbox"
        options={toOptions(zones)}
        error={errors.zones?.message}
        inputProps={register("zones")}
      />
      <SaveRow error={errors.root?.message} isSaved={save.isSuccess} isSaving={isSubmitting} />
    </form>
  );
}

export function StudentProfileForm() {
  const profile = useApi("/profiles/student/");
  const categories = useApi("/catalog/categories/");
  const zones = useApi("/catalog/zones/");
  return (
    <QueryView query={categories}>
      {(categoryList) => (
        <QueryView query={zones}>
          {(zoneList) => (
            <QueryView query={profile}>
              {(saved) => <EditForm profile={saved} categories={categoryList} zones={zoneList} />}
            </QueryView>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}
