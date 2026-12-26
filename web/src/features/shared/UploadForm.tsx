import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { DocType } from "../../api/types";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { SelectField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { DOC_TYPES } from "../../lib/status";

const MAX_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["image/jpeg", "image/png"];

/** A quick check to save a slow upload. The API inspects the real content. */
const schema = z.object({
  doc_type: z.string().min(1, "Choose the kind of document."),
  file: z
    .custom<FileList>()
    .refine((files) => files.length === 1, "Choose a file.")
    .refine((files) => FILE_TYPES.includes(files[0]?.type ?? ""), "Use a JPEG or PNG photo.")
    .refine((files) => (files[0]?.size ?? 0) <= MAX_BYTES, "The file is larger than 5 MB."),
});

export function UploadForm({ types }: { types: DocType[] }) {
  const upload = useApiMutation("post", "/kyc/documents/");
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { doc_type: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ doc_type, file }) => {
    const chosen = file[0];
    if (!chosen) return;
    const body = new FormData();
    body.set("doc_type", doc_type);
    body.set("file", chosen);
    try {
      await upload.mutateAsync({ body });
      reset();
    } catch (error) {
      showApiError(error, setError, ["doc_type", "file"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <SelectField
        label="Kind of document"
        placeholder="Choose one"
        options={types.map((value) => ({ value, label: DOC_TYPES[value] }))}
        error={errors.doc_type?.message}
        {...register("doc_type")}
      />
      <TextField
        label="File"
        hint="A JPEG or PNG photo, up to 5 MB. Every corner should be readable."
        type="file"
        accept={FILE_TYPES.join(",")}
        error={errors.file?.message}
        {...register("file")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <div>
        <Button type="submit" busyLabel={isSubmitting && "Uploading…"}>
          Upload document
        </Button>
      </div>
    </form>
  );
}
