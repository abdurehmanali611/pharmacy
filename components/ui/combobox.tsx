"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type ComboboxOption = {
  value: string;
  label: string;
  hint?: string;
  /** Extra text matched by search but never rendered. */
  keywords?: string;
  icon?: React.ReactNode;
  /** Optional count badge rendered on the right of the option. */
  count?: number;
  /** MultiCombobox only: custom row in the list, in place of label and hint. */
  content?: React.ReactNode;
  /** MultiCombobox only: shown on the button when this is the one choice. */
  selectedContent?: React.ReactNode;
};

/**
 * Searchable single-select combobox built on the shadcn Popover + Command
 * primitives. Same interaction pattern used across the hotcol-user app.
 */
export function Combobox({
  value,
  onChange,
  options,
  placeholder = "Select…",
  emptyText = "No matches.",
  searchPlaceholder = "Search…",
  disabled = false,
  className,
  contentClassName,
  id,
  align = "start",
  fullLabels = false,
  modal = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  id?: string;
  align?: "start" | "center" | "end";
  /** Show every label in full (no ellipsis); the list grows to fit the longest one. */
  fullLabels?: boolean;
  /** Set inside a dialog, otherwise the list cannot be scrolled with the wheel. */
  modal?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!query) return options;
    return options.filter((option) => {
      const haystack =
        `${option.label} ${option.hint ?? ""} ${option.keywords ?? ""} ${option.value}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [options, query]);

  const selected = options.find((option) => option.value === value);

  return (
    <Popover
      modal={modal}
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-11 w-full justify-between gap-2 border-white/12 bg-[var(--base-panel)]/80 font-normal text-white transition-colors hover:border-apex-orange/45 hover:bg-[var(--base-panel)] hover:text-white aria-expanded:border-apex-orange/50 aria-expanded:bg-[var(--base-panel)] aria-expanded:text-white",
            className,
          )}
        >
          <span
            className={cn(
              "flex min-w-0 items-center gap-2 text-left",
              fullLabels ? "whitespace-nowrap" : "truncate",
              !selected && "text-white/40",
            )}
          >
            {selected?.icon}
            <span className={fullLabels ? undefined : "truncate"}>{selected?.label ?? placeholder}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/40" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className={cn(
          "w-(--radix-popover-trigger-width) border-apex-orange/20 bg-[var(--base-panel)] p-1.5",
          fullLabels && "w-auto min-w-(--radix-popover-trigger-width) max-w-[min(26rem,calc(100vw-2rem))]",
          contentClassName,
        )}
      >
        <Command shouldFilter={false} className="bg-transparent text-white">
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {filtered.length === 0 ? (
              <CommandEmpty>{emptyText}</CommandEmpty>
            ) : (
              <CommandGroup>
                {filtered.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <CommandItem
                      key={option.value}
                      value={`${option.value}-${option.label}`}
                      className="rounded-lg px-3 py-2.5 text-white/75 transition-colors hover:bg-apex-orange/10 hover:text-white data-[selected=true]:bg-apex-orange/18 data-[selected=true]:text-white"
                      onSelect={() => {
                        onChange(option.value);
                        setOpen(false);
                        setSearch("");
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4 shrink-0",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className={cn("flex min-w-0 flex-1 items-center gap-2", !fullLabels && "truncate")}>
                        {option.icon}
                        <span className={fullLabels ? "whitespace-nowrap" : "truncate"}>{option.label}</span>
                        {option.hint ? (
                          <span className="text-muted-foreground">
                            · {option.hint}
                          </span>
                        ) : null}
                      </span>
                      {typeof option.count === "number" ? (
                        <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">
                          {option.count}
                        </span>
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Searchable multi-select combobox. Selecting toggles values; popover stays open.
 */
export function MultiCombobox({
  values,
  onChange,
  options,
  placeholder = "Select…",
  emptyText = "No matches.",
  searchPlaceholder = "Search…",
  disabled = false,
  className,
  contentClassName,
  id,
  align = "start",
  modal = false,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  options: ComboboxOption[];
  placeholder?: string;
  emptyText?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  id?: string;
  align?: "start" | "center" | "end";
  modal?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedSet = useMemo(() => new Set(values), [values]);
  const query = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!query) return options;
    return options.filter((option) => {
      const haystack =
        `${option.label} ${option.hint ?? ""} ${option.keywords ?? ""} ${option.value}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [options, query]);

  const selectedOptions = options.filter((option) => selectedSet.has(option.value));
  const selectedLabels = selectedOptions.map((option) => option.label);
  const onlyContent = selectedOptions.length === 1 ? selectedOptions[0].selectedContent : undefined;

  const toggle = (value: string) => {
    if (selectedSet.has(value)) {
      onChange(values.filter((item) => item !== value));
      return;
    }
    onChange([...values, value]);
  };

  return (
    <Popover
      modal={modal}
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-11 w-full justify-between gap-2 border-white/12 bg-[var(--base-panel)]/80 font-normal text-white transition-colors hover:border-apex-orange/45 hover:bg-[var(--base-panel)] hover:text-white aria-expanded:border-apex-orange/50 aria-expanded:bg-[var(--base-panel)] aria-expanded:text-white",
            className,
          )}
        >
          <span
            className={cn(
              "min-w-0 truncate text-left",
              onlyContent ? "flex-1" : null,
              !selectedLabels.length && "text-white/40",
            )}
          >
            {onlyContent
              ? onlyContent
              : selectedLabels.length
              ? selectedLabels.length <= 2
                ? selectedLabels.join(", ")
                : `${selectedLabels.length} medicines selected`
              : placeholder}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/40" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className={cn(
          "w-(--radix-popover-trigger-width) border-apex-orange/20 bg-[var(--base-panel)] p-1.5",
          contentClassName,
        )}
      >
        <Command shouldFilter={false} className="bg-transparent text-white">
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {filtered.length === 0 ? (
              <CommandEmpty>{emptyText}</CommandEmpty>
            ) : (
              <CommandGroup>
                {filtered.map((option) => {
                  const isSelected = selectedSet.has(option.value);
                  return (
                    <CommandItem
                      key={option.value}
                      value={`${option.value}-${option.label}`}
                      className="rounded-lg px-3 py-2.5 text-white/75 transition-colors hover:bg-apex-orange/10 hover:text-white data-[selected=true]:bg-apex-orange/18 data-[selected=true]:text-white"
                      onSelect={() => toggle(option.value)}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4 shrink-0",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                      />
                      {option.content ? (
                        <span className="min-w-0 flex-1">{option.content}</span>
                      ) : (
                        <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
                          {option.icon}
                          <span className="truncate">{option.label}</span>
                          {option.hint ? (
                            <span className="text-muted-foreground">· {option.hint}</span>
                          ) : null}
                        </span>
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
