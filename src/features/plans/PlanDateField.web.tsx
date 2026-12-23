import React from "react";
import PickerField from "@/components/PickerField";

export default function PlanDateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <PickerField label={label} value={value} onChange={onChange} clearLabel="Decide later" />;
}
