import './Button.css' 

export default function Button({ children, variant = 'primary', 
size, ...props })
 { 
    const sizeClass = size === 'sm' ? 'btn-sm' : '' 
    return ( 
        <button className={`btn btn-${variant} ${sizeClass}`} 
{...props}> 
            {children} 
        </button> 
) 
}