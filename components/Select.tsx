import { forwardRef, type SelectHTMLAttributes } from "react";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <span className="cmm-select">
      <select ref={ref} className={className} {...props}>
        {children}
      </select>
    </span>
  );
});
