import Image from "next/image";

/** The approved logo, with its transparent safety margin cropped only for display. */
export function BrandLogo({ className = "" }: { className?: string }) {
  return <span className={`brand-logo ${className}`}>
    <Image src="/brand/mithra-logo.png" alt="Mithra" width={2172} height={724} sizes="220px" priority className="brand-logo-image"/>
    {/* Keep the emblem's original colors when the wordmark becomes white at night. */}
    <Image src="/brand/mithra-logo.png" alt="" aria-hidden="true" width={2172} height={724} sizes="220px" className="brand-logo-image brand-logo-emblem"/>
  </span>;
}
