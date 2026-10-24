import './Avatar.css' 

export default function Avatar({ initials, src, size = 36 }) { 
    if (src) {
        return (
            <img 
                src={src} 
                alt="Avatar" 
                className="avatar" 
                style={{ width: `${size}px`, height: `${size}px`, objectFit: 'cover' }} 
            />
        );
    }
    return (
        <div 
            className="avatar" 
            style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(11, Math.round(size * 0.38))}px`, fontWeight: 600 }}
        >
            {initials || 'U'}
        </div> 
    );
} 