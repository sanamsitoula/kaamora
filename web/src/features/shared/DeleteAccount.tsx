import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { request } from "../../api/request";
import { useAuth } from "../../auth/context";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { CheckboxField } from "../../components/fields";

/** Two deliberate steps: tick the box, then press the button. */
export function DeleteAccount() {
  const { forgetEverywhere } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isSure, setIsSure] = useState(false);
  const [isUnticked, setIsUnticked] = useState(false);
  const remove = useMutation({
    mutationFn: () => request("post", "/me/delete/", { body: { confirm: true } }),
    onSuccess: forgetEverywhere,
  });

  const close = () => {
    setIsOpen(false);
    setIsSure(false);
    setIsUnticked(false);
    remove.reset();
  };

  return (
    <div>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        Delete account
      </Button>
      {isOpen && (
        <ActionDialog
          title="Delete your account?"
          confirmLabel="Delete my account"
          busyLabel="Deleting…"
          dismissLabel="Keep account"
          isDanger
          action={remove}
          onConfirm={() => {
            setIsUnticked(!isSure);
            if (isSure) remove.mutate();
          }}
          onClose={close}
        >
          <p>
            You will be signed out and cannot get the account back. Finish or cancel open work first, and
            wait for any payout or dispute to be settled.
          </p>
          <CheckboxField
            label="I understand that this cannot be undone"
            checked={isSure}
            onChange={(event) => setIsSure(event.target.checked)}
          />
          {isUnticked && (
            <p role="alert" className="text-sm font-medium text-danger">
              Tick the box to confirm.
            </p>
          )}
        </ActionDialog>
      )}
    </div>
  );
}
