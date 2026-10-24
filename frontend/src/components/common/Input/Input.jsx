import './Input.css' 

export default function Input({ label, ...props }) { 
    return ( 
        <div className="auth-field"> 
            {label && <label>{label}</label>} 
            <input {...props} /> 
        </div> 
) 
}