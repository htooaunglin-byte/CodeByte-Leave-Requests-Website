/** The official supplied CodeByte bitmap artwork, trimmed for transparent surfaces. */
export default function Logo({ className = "h-8" }: { className?: string }) {
  return (
    <div className={`cb-logo flex items-center select-none ${className}`}>
      <img className="cb-logo-full cb-logo-light" src="/brand-light.webp" alt="CodeByte" draggable={false} />
      <img className="cb-logo-full cb-logo-dark" src="/brand-dark.webp" alt="CodeByte" draggable={false} />
      <img className="cb-logo-mark cb-logo-light" src="/brand-mark-light.webp" alt="CodeByte" draggable={false} />
      <img className="cb-logo-mark cb-logo-dark" src="/brand-mark-dark.webp" alt="CodeByte" draggable={false} />
    </div>
  );
}
