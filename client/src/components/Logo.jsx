// ClickfieldAI wordmark — bold-italic serif with the red underline accent.
// Color follows currentColor so it reads white on the dark sidebar and dark
// anywhere on a light surface.
export default function Logo({ size = 26, className = '' }) {
  return (
    <span className={`cf-logo ${className}`} style={{ fontSize: size }} aria-label="ClickfieldAI">
      Clickfield<span className="cf-logo-ai">AI</span>
    </span>
  )
}
