"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { headerIconButton } from "@/components/chrome/HeaderActions";
import CustomFormField, { formFieldTypes } from "@/components/customFormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChangePassword } from "@/lib/actions";
import { changePasswordWithConfirm } from "@/lib/validations";

type Values = z.infer<typeof changePasswordWithConfirm>;

const EMPTY: Values = { old_password: "", new_password: "", confirm_new_password: "" };

const FIELDS: { name: keyof Values; label: string; placeholder: string }[] = [
  { name: "old_password", label: "Current password", placeholder: "Enter current password" },
  { name: "new_password", label: "New password", placeholder: "Enter new password" },
  { name: "confirm_new_password", label: "Confirm password", placeholder: "Confirm new password" },
];

/** Key button in the top bar that opens a dialog to change your own password. */
export function ChangePasswordButton() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(changePasswordWithConfirm),
    defaultValues: EMPTY,
  });

  const change = (next: boolean) => {
    if (saving) return;
    setOpen(next);
    if (!next) form.reset(EMPTY);
  };

  const submit = async (data: Values) => {
    // ChangePassword reports its own errors and returns nothing when it fails.
    const result = await ChangePassword(
      { old_password: data.old_password, new_password: data.new_password },
      setSaving,
    );
    if (!result) return;
    setOpen(false);
    form.reset(EMPTY);
  };

  return (
    <>
      <button
        type="button"
        className={headerIconButton}
        onClick={() => setOpen(true)}
        aria-label="Change password"
        title="Change password"
      >
        <KeyRound className="size-[1.1rem]" />
      </button>

      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 font-display text-xl font-bold">
              <span className="tint-icon tint-violet flex size-9 items-center justify-center rounded-xl">
                <KeyRound className="size-4" />
              </span>
              Change password
            </DialogTitle>
            <DialogDescription>Update the password you use to sign in.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(submit)}>
            {FIELDS.map((field) => (
              <CustomFormField
                key={field.name}
                name={field.name}
                control={form.control}
                fieldType={formFieldTypes.INPUT}
                type="password"
                label={field.label}
                placeholder={field.placeholder}
              />
            ))}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" disabled={saving} onClick={() => change(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Updating…" : "Update password"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
