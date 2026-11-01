import { useState } from 'react';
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

const Svg = ({ children }) => ( 
 <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" 
 strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"> 
 {children} 
 </svg> 
); 
/** 
 * Same as <input type="password" ...> plus an eye button. 
 * The password is hidden by default. Click the eye to show it, click again to hide it. 
 */ 
export function PasswordInput(props) { 
 const [show, setShow] = useState(false); 
 return ( 
 <div className="pw-wrap"> 
 <input {...props} type={show ? 'text' : 'password'} /> 
 <button 
 type="button" 
 className="pw-toggle" 
 onClick={() => setShow((s) => !s)} 
 aria-label={show ? 'Hide password' : 'Show password'} 
 aria-pressed={show} 
 > 
 {show ? ( 
 <Svg> 
 <path d="M17.9 17.9A10.3 10.3 0 0 1 12 19C5.5 19 2 12 2 12a18 18 0 0 1 4.1-5.1M9.9 
 5.2A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.2 3.2" /> 
 <path d="M3 3l18 18" /> 
 </Svg> 
 ) : ( 
 <Svg> 
 <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /> 
 <circle cx="12" cy="12" r="3" /> 
 </Svg> 
 )} 
 </button> 
 </div> 
 ); 
}
