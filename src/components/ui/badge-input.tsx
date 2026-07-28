"use client";

import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type BadgeInputProps = {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  options?: readonly string[];
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  pattern?: string;
  className?: string;
};

function uniqueTrimmed(values: string[]) {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter(Boolean)),
  );
}

export function BadgeInput({
  values,
  onChange,
  placeholder,
  disabled,
  options,
  inputMode,
  pattern,
  className,
}: BadgeInputProps) {
  function addValues(rawValue: string) {
    const nextValues = uniqueTrimmed([
      ...values,
      ...rawValue.split(",").map((value) => value.trim()),
    ]);
    onChange(nextValues);
  }

  function removeValue(valueToRemove: string) {
    onChange(values.filter((value) => value !== valueToRemove));
  }

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex min-h-10 flex-wrap items-center gap-2 rounded-md border border-input bg-background px-3 py-2 shadow-sm focus-within:ring-2 focus-within:ring-ring",
          disabled && "opacity-50",
          className,
        )}
      >
        {values.map((value) => (
          <Badge key={value} variant="secondary" className="gap-1 pr-1">
            {value}
            <button
              type="button"
              aria-label={`Remove ${value}`}
              className="rounded-sm p-0.5 hover:bg-background/80"
              disabled={disabled}
              onClick={() => removeValue(value)}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        <Input
          className="h-7 min-w-36 flex-1 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0"
          disabled={disabled}
          inputMode={inputMode}
          pattern={pattern}
          placeholder={values.length === 0 ? placeholder : undefined}
          onBlur={(event) => {
            addValues(event.currentTarget.value);
            event.currentTarget.value = "";
          }}
          onChange={(event) => {
            if (event.currentTarget.value.includes(",")) {
              addValues(event.currentTarget.value);
              event.currentTarget.value = "";
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== ",") {
              return;
            }

            event.preventDefault();
            addValues(event.currentTarget.value);
            event.currentTarget.value = "";
          }}
        />
      </div>

      {options ? (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Button
              key={option}
              type="button"
              variant={values.includes(option) ? "secondary" : "outline"}
              size="sm"
              disabled={disabled}
              onClick={() => addValues(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
