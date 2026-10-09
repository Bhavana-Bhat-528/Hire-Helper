import './SidebarItem.css' 

export default function SidebarItem({ children, active, onClick, danger }) { 
    if (danger) { 
        return <div className="side-logout" onClick={onClick}>{children} 
    </div> 
    } 
    return ( 
        <div className={`side-item ${active ? 'active' : ''}`} onClick= {onClick}> 
        {children} 
        </div> 
) 
} 