"use client";
import Icon from "@/components/Icon";

export default function PrintButton() {
  return (
    <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
      <Icon name="file" size={15} /> Print
    </button>
  );
}
