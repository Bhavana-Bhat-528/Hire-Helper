import '../../pages/Login.css'; 
import './AuthExtras.css';

//Shared card shell so every auth page matches the existing Login page.
 export default function AuthCard({ title, intro, children }) {   
    return (     
    <main className="login-page">
      <section className="login-card" aria-labelledby="auth-title">
        <div className="login-brand">
          <div className="login-brand-mark" aria-hidden="true">H</div>
          <div>
            <p className="login-brand-name">Hire-Helper</p>
            <p className="login-brand-tagline">Everyday Services Solved</p>
          </div>
        </div>
        <h1 id="auth-title">{title}</h1>
        {intro && <p className="login-intro">{intro}</p>}
        {children}
      </section>
    </main>
  );
}
