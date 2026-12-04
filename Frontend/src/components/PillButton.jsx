/** Primary pill button (Figma "Component 2"). */
export default function PillButton({ children, className = '', ...props }) {
  return (
    <button className={`pill-button ${className}`} {...props}>
      {children}
    </button>
  );
}
