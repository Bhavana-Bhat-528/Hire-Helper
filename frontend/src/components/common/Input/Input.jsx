import './Input.css' 

export default function Input({ label, as = 'input', error, helperText, children, ...props }) { 
    return ( 
        <div className="auth-field"> 
            {label && <label>{label}</label>} 
            {as === 'textarea' ? (
                <textarea {...props}>{children}</textarea>
            ) : as === 'select' ? (
                <select {...props}>{children}</select>
            ) : (
                <input {...props} /> 
            )}
            {error && <span style={{ color: 'var(--coral)', fontSize: '12px', marginTop: '4px', display: 'block', fontWeight: 500 }}>{error}</span>}
            {helperText && !error && <span style={{ color: 'var(--ink-soft)', fontSize: '11px', marginTop: '4px', display: 'block' }}>{helperText}</span>}
        </div> 
    ) 
}