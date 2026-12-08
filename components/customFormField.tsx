/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import * as React from "react";
import { format } from "date-fns";
import { CalendarIcon, ImageIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera, FileText, Loader2, Trash2 } from "lucide-react";
import { isPdfUrl } from "@/lib/printDocument";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { Controller } from "react-hook-form";
import { toast } from "sonner";

import { PhoneInput } from "@/components/phone-input";
import { CameraDialog } from "@/components/ui/camera-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { uploadImageToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

export enum formFieldTypes {
  INPUT = "input",
  CALENDAR = "calendar",
  RADIO_BUTTON = "radioButton",
  SELECT = "select",
  TAG_INPUT = "tagInput",
  TEXTAREA = "textarea",
  IMAGE_UPLOADER = "imageUploader",
  SKELETON = "skeleton",
  ALERTDIALOG = "alertDialog",
  SWITCH = "switch",
  PHONE_INPUT = "phoneInput",
}

type SelectOption = {
  label: string;
  value: string;
  description?: string;
};

type BaseProps<T extends FieldValues> = {
  control?: Control<T>;
  name?: FieldPath<T>;
  fieldType: formFieldTypes;
  label?: string;
  placeholder?: string;
  description?: string;
  type?: string;
  disabled?: boolean;
  options?: SelectOption[];
  className?: string; // Prop enabled for custom styling
  labelClassName?: string; // Label-only styling (e.g. warm/cool panel labels)
  inputClassName?: string; // Input-only styling (e.g. dark auth fields)
  radioOrientation?: "vertical" | "horizontal"; // Layout for RADIO_BUTTON options
  showOptionDescription?: boolean; // Toggle RADIO_BUTTON option descriptions
  accept?: string;
  addPlaceholder?: string;
  renderSkeleton?: (field: {
    value: unknown;
    onChange: (value: unknown) => void;
  }) => React.ReactNode;
  dialogTitle?: string;
  dialogDescription?: string;
  dialogTriggerLabel?: string;
  dialogActionLabel?: string;
  dialogCancelLabel?: string;
  onAlertAction?: () => void;
  onUploadingChange?: (uploading: boolean) => void; // IMAGE_UPLOADER
};

type ControlledProps<T extends FieldValues> = BaseProps<T> & {
  control: Control<T>;
  name: FieldPath<T>;
};

type AlertDialogProps<T extends FieldValues> = BaseProps<T> & {
  fieldType: formFieldTypes.ALERTDIALOG;
  dialogTitle: string;
  dialogDescription: string;
};

type CustomFormFieldProps<T extends FieldValues> =
  | ControlledProps<T>
  | AlertDialogProps<T>;

export const CloudinaryImageUploader = ({
  id,
  value,
  placeholder,
  accept,
  disabled,
  onChange,
  onUploadingChange,
}: {
  id: string;
  value: unknown;
  placeholder?: string;
  accept?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  /** Lets a surrounding dialog stay open and hold back saving while a file is on its way. */
  onUploadingChange?: (uploading: boolean) => void;
}) => {
  const [previewUrl, setPreviewUrl] = React.useState<string>(
    typeof value === "string" ? value : "",
  );
  const [uploading, setUploading] = React.useState(false);
  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [previewIsPdf, setPreviewIsPdf] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  const reportRef = React.useRef(onUploadingChange);
  React.useEffect(() => {
    reportRef.current = onUploadingChange;
  });
  React.useEffect(() => {
    if (!uploading) return;
    reportRef.current?.(true);
    return () => reportRef.current?.(false);
  }, [uploading]);

  React.useEffect(() => {
    (() => {
      setPreviewUrl(typeof value === "string" ? value : "");
    })();
  }, [value]);

  const uploadFile = async (file: File, doneMessage?: string) => {
    const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!pdf && !file.type.startsWith("image/")) {
      toast.error("Choose an image file");
      return;
    }
    if (pdf && !accept?.includes("pdf")) {
      toast.error("A PDF cannot be used here. Choose an image.");
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setPreviewIsPdf(pdf);
    setPreviewUrl(localPreview);
    setUploading(true);

    try {
      const uploadedUrl = await uploadImageToCloudinary(file);
      onChange(uploadedUrl);
      setPreviewUrl(uploadedUrl);
      toast.success(doneMessage ?? (pdf ? "PDF uploaded successfully" : "Image uploaded successfully"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
      setPreviewIsPdf(false);
      setPreviewUrl(typeof value === "string" ? value : "");
    } finally {
      URL.revokeObjectURL(localPreview);
      setUploading(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so picking the same file again after a failure still triggers.
    event.target.value = "";
    if (file) void uploadFile(file);
  };

  const handleCameraCapture = (file: File) => void uploadFile(file, "Photo captured and uploaded successfully");

  const busy = disabled || uploading;

  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-white/6 p-4">
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file && !busy) void uploadFile(file);
        }}
        className={cn(
          "field-well relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border bg-white/5 px-4 py-8 text-center transition-colors",
          dragging && "!border-emerald-300 !bg-emerald-900",
        )}
      >
        {uploading ? (
          <div
            role="status"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[var(--base-deep)]/90"
          >
            <Loader2 className="size-8 animate-spin text-emerald-300" />
            <p className="text-sm font-bold text-white">Uploading…</p>
            <p className="text-xs text-sky-200">Please keep this window open</p>
          </div>
        ) : null}
        {previewUrl && (previewIsPdf || isPdfUrl(previewUrl)) ? (
          <div className="relative flex h-40 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/10 bg-white/4">
            <FileText className="size-10 text-rose-300" />
            <p className="text-sm font-semibold text-white">{uploading ? "Uploading PDF..." : "PDF document attached"}</p>
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-xs font-semibold text-cyan-200 underline underline-offset-2"
            >
              Open to check
            </a>
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity hover:opacity-100">
              {uploading ? "Uploading..." : "Change file"}
            </div>
          </div>
        ) : previewUrl ? (
          <div className="relative h-40 w-full overflow-hidden rounded-2xl border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Uploaded preview" className="h-full w-full bg-white object-contain" />
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity hover:opacity-100">
              {uploading ? "Uploading..." : "Change image"}
            </div>
          </div>
        ) : (
          <>
            <HugeiconsIcon
              icon={ImageIcon}
              strokeWidth={2}
              className="size-8 text-apex-orange-light"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-stone-100">
                {uploading
                  ? "Uploading image..."
                  : (placeholder ?? "Upload an image")}
              </p>
              <p className="text-xs text-stone-400">
                {accept?.includes("pdf") ? "PNG, JPG, WebP or scanned PDF" : "PNG, JPG, or WebP supported"}
              </p>
            </div>
          </>
        )}
      </label>
      <Input
        id={id}
        type="file"
        accept={accept ?? "image/*"}
        className="hidden"
        disabled={disabled || uploading}
        onChange={handleImageUpload}
      />
      <div className="mt-3 flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uploading}
          onClick={() => setCameraOpen(true)}
          className="gap-2 rounded-xl border-white/12 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
        >
          <Camera className="h-4 w-4 text-apex-orange-light" />
          Take a photo
        </Button>
        {previewUrl && !uploading ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => {
              setPreviewUrl("");
              setPreviewIsPdf(false);
              onChange("");
            }}
            className="gap-1.5 text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <Trash2 className="h-4 w-4" />
            Remove
          </Button>
        ) : null}
        <p className="ml-auto hidden text-xs text-sky-200 sm:block">or drop a file above</p>
      </div>
      <CameraDialog
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onCapture={handleCameraCapture}
      />
    </div>
  );
};

const CustomFormField = <T extends FieldValues>(
  props: CustomFormFieldProps<T>,
) => {
  if (props.fieldType === formFieldTypes.ALERTDIALOG) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="outline">
            {props.dialogTriggerLabel ?? "Open Dialog"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{props.dialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {props.dialogDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {props.dialogCancelLabel ?? "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction onClick={props.onAlertAction}>
              {props.dialogActionLabel ?? "Continue"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  const {
    control,
    name,
    fieldType,
    label,
    placeholder,
    description,
    type = "text",
    disabled,
    options = [],
    className,
    labelClassName,
    inputClassName,
    radioOrientation = "vertical",
    showOptionDescription = true,
    accept,
    addPlaceholder,
    renderSkeleton,
    onUploadingChange,
  } = props as ControlledProps<T>;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const hasError = Boolean(fieldState.error);
        const dateValue =
          (field.value as any) instanceof Date
            ? field.value
            : typeof field.value === "string" && field.value
              ? new Date(field.value)
              : undefined;

        return (
          <Field className={cn("min-w-0 flex-col gap-1.5", className)} data-invalid={hasError || undefined}>
            {label ? (
              <FieldLabel
                className={cn("text-sm font-semibold tracking-[0.01em] text-slate-200/90", labelClassName)}
                htmlFor={String(name)}
              >
                {label}
              </FieldLabel>
            ) : null}
            <FieldContent className="w-full">
              {fieldType === formFieldTypes.INPUT ? (
                <Input
                  id={String(name)}
                  type={type}
                  placeholder={placeholder}
                  disabled={disabled}
                  aria-invalid={hasError}
                  value={(field.value as string | number | undefined | null) ?? ""}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    if (type === "number") {
                      const raw = event.target.value;
                      field.onChange(raw === "" ? undefined : Number(raw));
                      return;
                    }
                    field.onChange(event);
                  }}
                  name={field.name}
                  className={cn(className, inputClassName)}
                />
              ) : null}

              {fieldType === formFieldTypes.TAG_INPUT ? (
                <TagInput
                  id={String(name)}
                  disabled={disabled}
                  placeholder={placeholder}
                  addPlaceholder={addPlaceholder}
                  value={Array.isArray(field.value) ? field.value : []}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  className={className}
                />
              ) : null}

              {fieldType === formFieldTypes.TEXTAREA ? (
                <Textarea
                  id={String(name)}
                  placeholder={placeholder}
                  disabled={disabled}
                  aria-invalid={hasError}
                  value={(field.value as string) ?? ""}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  name={field.name}
                  className={cn(className, inputClassName)}
                />
              ) : null}

              {fieldType === formFieldTypes.SELECT ? (
                <Select
                  value={(field.value as string) ?? ""}
                  onValueChange={field.onChange}
                  disabled={disabled}
                >
                  <SelectTrigger
                    id={String(name)}
                    className={cn("w-full", className)}
                    aria-invalid={hasError}
                  >
                    <SelectValue placeholder={placeholder} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              ) : null}

              {fieldType === formFieldTypes.PHONE_INPUT ? (
                <PhoneInput
                  id={String(name)}
                  placeholder={placeholder}
                  disabled={disabled}
                  aria-invalid={hasError}
                  defaultCountry="ET"
                  international
                  value={(field.value as string) ?? ""}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  name={field.name}
                  className={className}
                />
              ) : null}

              {fieldType === formFieldTypes.CALENDAR ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className={cn(className, inputClassName)}
                    >
                      <span
                        className={
                          dateValue
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {dateValue
                          ? format(dateValue, "PPP")
                          : (placeholder ?? "Pick a date")}
                      </span>
                      <HugeiconsIcon
                        icon={CalendarIcon}
                        strokeWidth={2}
                        className="size-4"
                      />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto rounded-none border-0 bg-none p-0 shadow-none ring-0"
                    align="start"
                  >
                    <Calendar
                      mode="single"
                      selected={dateValue}
                      onSelect={(date) => field.onChange(date ?? null)}
                    />
                  </PopoverContent>
                </Popover>
              ) : null}

              {fieldType === formFieldTypes.RADIO_BUTTON ? (
                <RadioGroup
                  value={(field.value as string) ?? ""}
                  onValueChange={field.onChange}
                  className={cn(
                    radioOrientation === "horizontal"
                      ? "grid-flow-col auto-cols-fr gap-3"
                      : "gap-3",
                  )}
                >
                  {options.map((option) => (
                    <Field
                      key={option.value}
                      orientation="horizontal"
                      className={cn(
                        "field-well rounded-2xl border",
                        radioOrientation === "horizontal" ? "p-3" : "p-4",
                      )}
                    >
                      <RadioGroupItem
                        id={`${String(name)}-${option.value}`}
                        value={option.value}
                      />
                      <FieldContent className="gap-1">
                        <FieldLabel
                          htmlFor={`${String(name)}-${option.value}`}
                          className="font-normal text-stone-100"
                        >
                          {option.label}
                        </FieldLabel>
                        {showOptionDescription && option.description ? (
                          <FieldDescription>
                            {option.description}
                          </FieldDescription>
                        ) : null}
                      </FieldContent>
                    </Field>
                  ))}
                </RadioGroup>
              ) : null}

              {fieldType === formFieldTypes.SWITCH ? (
                <Field
                  orientation="horizontal"
                  className="field-well justify-between rounded-2xl border p-4"
                >
                  <FieldContent className="gap-1">
                    <FieldLabel
                      htmlFor={String(name)}
                      className="font-normal text-stone-100"
                    >
                      {label}
                    </FieldLabel>
                    {description ? (
                      <FieldDescription>{description}</FieldDescription>
                    ) : null}
                  </FieldContent>
                  <Switch
                    id={String(name)}
                    checked={Boolean(field.value)}
                    onCheckedChange={field.onChange}
                    disabled={disabled}
                  />
                </Field>
              ) : null}

              {fieldType === formFieldTypes.IMAGE_UPLOADER ? (
                <CloudinaryImageUploader
                  id={String(name)}
                  value={field.value}
                  placeholder={placeholder}
                  accept={accept}
                  disabled={disabled}
                  onChange={(uploadedUrl) => field.onChange(uploadedUrl)}
                  onUploadingChange={onUploadingChange}
                />
              ) : null}

              {fieldType === formFieldTypes.SKELETON && renderSkeleton ? (
                <div>
                  {renderSkeleton({
                    value: field.value,
                    onChange: field.onChange,
                  })}
                </div>
              ) : null}

              {description && fieldType !== formFieldTypes.SWITCH ? (
                <FieldDescription>{description}</FieldDescription>
              ) : null}
              <FieldError
                errors={fieldState.error ? [fieldState.error] : undefined}
              />
            </FieldContent>
          </Field>
        );
      }}
    />
  );
};

const TagInput = ({
  id,
  value,
  placeholder,
  addPlaceholder,
  disabled,
  onChange,
  onBlur,
  className,
}: {
  id: string;
  value: string[];
  placeholder?: string;
  addPlaceholder?: string;
  disabled?: boolean;
  onChange: (value: string[]) => void;
  onBlur: () => void;
  className?: string;
}) => {
  const [draft, setDraft] = React.useState("");

  const addTag = () => {
    const nextValue = draft.trim();

    if (!nextValue) {
      return;
    }

    if (value.includes(nextValue)) {
      setDraft("");
      return;
    }

    onChange([...value, nextValue]);
    setDraft("");
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((item) => item !== tag));
  };

  return (
    <div className={cn("w-full space-y-3", className)}>
      {value.length ? (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/5 p-3">
          {value.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => removeTag(tag)}
              className="inline-flex items-center gap-2 rounded-full border border-apex-orange/20 bg-apex-orange/10 px-3 py-1 text-sm text-apex-orange-light transition hover:bg-apex-orange/20"
            >
              <span>{tag}</span>
              <span className="text-(--apex-orange)/80">x</span>
            </button>
          ))}
        </div>
      ) : null}
      <Input
        id={id}
        type="text"
        disabled={disabled}
        value={draft}
        placeholder={
          value.length
            ? (addPlaceholder ?? "Add another ingredient")
            : placeholder
        }
        onBlur={onBlur}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            addTag();
          }

          if (event.key === "Backspace" && !draft && value.length) {
            event.preventDefault();
            onChange(value.slice(0, -1));
          }
        }}
        className="w-full"
      />
    </div>
  );
};

export default CustomFormField;
