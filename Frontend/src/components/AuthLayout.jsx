import logo from '../assets/logo.svg';
import bgStripes from '../assets/bg-stripes.png';
import './auth.css';

/**
 * Shared shell for the Sign in / Sign up screens (Figma "Login" page):
 * decorative stripes in the top-left and bottom-right corners, the DueIt
 * logo, and a centered 392px column.
 */
export default function AuthLayout({ title, children }) {
  return (
    <main className="auth-page">
      <div className="auth-deco auth-deco--top-left" aria-hidden="true">
        <img src={bgStripes} alt="" />
      </div>
      <div className="auth-deco auth-deco--bottom-right" aria-hidden="true">
        <img src={bgStripes} alt="" />
      </div>

      <div className="auth-column">
        <img className="auth-logo" src={logo} alt="DueIt" width="120" height="35" />
        <h1 className="auth-title">{title}</h1>
        {children}
      </div>
    </main>
  );
}
