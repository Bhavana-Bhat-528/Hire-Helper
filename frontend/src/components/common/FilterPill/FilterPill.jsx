import './FilterPill.css' 

export default function FilterPill({ children, active, onClick }) { 
    return ( 
        <div className={`filter-pill ${active ? 'active' : ''}`} onClick={onClick}> 
            {children} 
        </div> 
) 
} 