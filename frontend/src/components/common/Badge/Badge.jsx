import './Badge.css' 

const STATUS_CLASS = { 
    // Task.status values 

    'Open': 'open', 
    'Assigned': 'assigned',
    'In Progress': 'progress', 
    'Awaiting Review': 'review',
    'Completed': 'completed', 
    'Closed': 'closed', 

    // Request.status values 
    
    'pending': 'pending', 
    'accepted': 'accepted', 
    'rejected': 'rejected', 
} 

export default function Badge({ status })
{ 
    const cls = STATUS_CLASS[status] || 'pending' 
        return <span className={`badge badge-${cls}`}>{status}</span> 
}